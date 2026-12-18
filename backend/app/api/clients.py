import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import (
    ClientContext,
    FirmContext,
    get_active_firm_membership,
    require_client_access,
    require_firm_admin,
)
from app.db.session import get_db
from app.models.tenancy import (
    ClientAssignment,
    ClientWorkspace,
    FirmMembership,
    MembershipStatus,
    User,
    WorkspaceStatus,
)
from app.schemas.tenancy import (
    AssignClientMemberRequest,
    ClientAssignmentOut,
    ClientWorkspaceOut,
    CreateClientWorkspaceRequest,
    UpdateClientWorkspaceRequest,
)
from app.services.audit import record_audit_event
from app.services.tenancy import list_accessible_clients, to_client_out

router = APIRouter(prefix="/api/clients", tags=["clients"])


def _get_firm_workspace_or_403(
    db: Session,
    *,
    client_id: uuid.UUID,
    firm_ctx: FirmContext,
) -> ClientWorkspace:
    workspace = db.scalar(
        select(ClientWorkspace).where(
            ClientWorkspace.id == client_id,
            ClientWorkspace.firm_id == firm_ctx.membership.firm_id,
        )
    )
    if workspace is None:
        record_audit_event(
            action="authz.denied",
            resource_type="client_workspace",
            resource_id=str(client_id),
            firm_id=firm_ctx.membership.firm_id,
            actor_user_id=firm_ctx.auth.user.id,
            client_workspace_id=client_id,
            metadata={"reason": "workspace_not_in_firm"},
            db=db,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied for this client workspace.",
        )
    return workspace


@router.get("", response_model=list[ClientWorkspaceOut])
def list_clients(
    firm_ctx: Annotated[FirmContext, Depends(get_active_firm_membership)],
    db: Annotated[Session, Depends(get_db)],
) -> list[ClientWorkspaceOut]:
    """List client workspaces in the active firm that the authenticated user can access."""
    workspaces = list_accessible_clients(
        db,
        firm_id=firm_ctx.membership.firm_id,
        user_id=firm_ctx.auth.user.id,
        role=firm_ctx.membership.role,
    )
    return [to_client_out(ws) for ws in workspaces]


@router.post("", response_model=ClientWorkspaceOut, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: CreateClientWorkspaceRequest,
    firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> ClientWorkspaceOut:
    """Create a client workspace inside the active firm and optionally assign firm members."""
    workspace = ClientWorkspace(
        firm_id=firm_ctx.membership.firm_id,
        name=payload.name,
        gstin=payload.gstin,
        status=WorkspaceStatus.ACTIVE.value,
        created_by=firm_ctx.auth.user.id,
    )
    db.add(workspace)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A client workspace with this name already exists in the active firm.",
        ) from exc

    unique_user_ids = list(dict.fromkeys(payload.assigned_user_ids))
    if unique_user_ids:
        valid_members = set(
            db.scalars(
                select(FirmMembership.user_id).where(
                    FirmMembership.firm_id == firm_ctx.membership.firm_id,
                    FirmMembership.user_id.in_(unique_user_ids),
                    FirmMembership.status == MembershipStatus.ACTIVE.value,
                )
            ).all()
        )
        invalid_users = [str(uid) for uid in unique_user_ids if uid not in valid_members]
        if invalid_users:
            record_audit_event(
                action="authz.denied",
                resource_type="client_assignment",
                resource_id=str(workspace.id),
                firm_id=firm_ctx.membership.firm_id,
                actor_user_id=firm_ctx.auth.user.id,
                client_workspace_id=workspace.id,
                metadata={"reason": "cross_firm_assignment_attempt", "user_ids": invalid_users},
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot assign users who are not active members of this firm.",
            )

        for uid in unique_user_ids:
            db.add(
                ClientAssignment(
                    firm_id=firm_ctx.membership.firm_id,
                    client_workspace_id=workspace.id,
                    user_id=uid,
                    assigned_by=firm_ctx.auth.user.id,
                )
            )
        db.flush()

    record_audit_event(
        action="client.create",
        resource_type="client_workspace",
        resource_id=str(workspace.id),
        firm_id=firm_ctx.membership.firm_id,
        actor_user_id=firm_ctx.auth.user.id,
        client_workspace_id=workspace.id,
        metadata={"name": workspace.name},
    )
    return to_client_out(workspace)


@router.get("/{client_id}", response_model=ClientWorkspaceOut)
def get_client(
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
) -> ClientWorkspaceOut:
    """Return details of an authorized client workspace."""
    return to_client_out(client_ctx.client)


@router.patch("/{client_id}", response_model=ClientWorkspaceOut)
def update_client(
    client_id: uuid.UUID,
    payload: UpdateClientWorkspaceRequest,
    firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> ClientWorkspaceOut:
    """Update a client workspace inside the active firm."""
    workspace = _get_firm_workspace_or_403(db, client_id=client_id, firm_ctx=firm_ctx)

    if payload.name is not None:
        workspace.name = payload.name
    if "gstin" in payload.model_fields_set:
        workspace.gstin = payload.gstin
    if payload.status is not None:
        workspace.status = payload.status.value

    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A client workspace with this name already exists in the active firm.",
        ) from exc

    record_audit_event(
        action="client.update",
        resource_type="client_workspace",
        resource_id=str(workspace.id),
        firm_id=firm_ctx.membership.firm_id,
        actor_user_id=firm_ctx.auth.user.id,
        client_workspace_id=workspace.id,
        db=db,
    )
    return to_client_out(workspace)


@router.get("/{client_id}/assignments", response_model=list[ClientAssignmentOut])
def list_client_assignments(
    client_id: uuid.UUID,
    firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> list[ClientAssignmentOut]:
    """List firm members explicitly assigned to the given client workspace."""
    workspace = _get_firm_workspace_or_403(db, client_id=client_id, firm_ctx=firm_ctx)

    rows = db.execute(
        select(ClientAssignment, User, FirmMembership)
        .join(User, User.id == ClientAssignment.user_id)
        .join(
            FirmMembership,
            (FirmMembership.firm_id == ClientAssignment.firm_id)
            & (FirmMembership.user_id == ClientAssignment.user_id),
        )
        .where(
            ClientAssignment.firm_id == firm_ctx.membership.firm_id,
            ClientAssignment.client_workspace_id == workspace.id,
        )
        .order_by(ClientAssignment.created_at.asc())
    ).all()

    return [
        ClientAssignmentOut(
            id=assignment.id,
            firm_id=assignment.firm_id,
            client_workspace_id=assignment.client_workspace_id,
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=membership.role,
            assigned_by=assignment.assigned_by,
            created_at=assignment.created_at,
        )
        for assignment, user, membership in rows
    ]


@router.post(
    "/{client_id}/assignments",
    response_model=ClientAssignmentOut,
    status_code=status.HTTP_201_CREATED,
)
def assign_client_member(
    client_id: uuid.UUID,
    payload: AssignClientMemberRequest,
    firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> ClientAssignmentOut:
    """Assign an active member of the same firm to a client workspace."""
    workspace = _get_firm_workspace_or_403(db, client_id=client_id, firm_ctx=firm_ctx)

    member_row = db.execute(
        select(FirmMembership, User)
        .join(User, User.id == FirmMembership.user_id)
        .where(
            FirmMembership.firm_id == firm_ctx.membership.firm_id,
            FirmMembership.user_id == payload.user_id,
            FirmMembership.status == MembershipStatus.ACTIVE.value,
        )
    ).first()

    if member_row is None:
        record_audit_event(
            action="authz.denied",
            resource_type="client_assignment",
            resource_id=str(workspace.id),
            firm_id=firm_ctx.membership.firm_id,
            actor_user_id=firm_ctx.auth.user.id,
            client_workspace_id=workspace.id,
            metadata={
                "reason": "cross_firm_assignment_attempt",
                "target_user_id": str(payload.user_id),
            },
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Target user is not an active member of this firm.",
        )

    target_membership, target_user = member_row

    existing = db.scalar(
        select(ClientAssignment).where(
            ClientAssignment.firm_id == firm_ctx.membership.firm_id,
            ClientAssignment.client_workspace_id == workspace.id,
            ClientAssignment.user_id == target_user.id,
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Member is already assigned to this client workspace.",
        )

    assignment = ClientAssignment(
        firm_id=firm_ctx.membership.firm_id,
        client_workspace_id=workspace.id,
        user_id=target_user.id,
        assigned_by=firm_ctx.auth.user.id,
    )
    db.add(assignment)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Member is already assigned to this client workspace.",
        ) from exc

    record_audit_event(
        action="client.assign",
        resource_type="client_assignment",
        resource_id=str(assignment.id),
        firm_id=firm_ctx.membership.firm_id,
        actor_user_id=firm_ctx.auth.user.id,
        client_workspace_id=workspace.id,
        metadata={"target_user_id": str(target_user.id)},
        db=db,
    )

    return ClientAssignmentOut(
        id=assignment.id,
        firm_id=assignment.firm_id,
        client_workspace_id=assignment.client_workspace_id,
        user_id=target_user.id,
        email=target_user.email,
        full_name=target_user.full_name,
        role=target_membership.role,
        assigned_by=assignment.assigned_by,
        created_at=assignment.created_at,
    )


@router.delete("/{client_id}/assignments/{user_id}", status_code=status.HTTP_200_OK)
def unassign_client_member(
    client_id: uuid.UUID,
    user_id: uuid.UUID,
    firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    """Remove a member's assignment from a client workspace inside the active firm."""
    workspace = _get_firm_workspace_or_403(db, client_id=client_id, firm_ctx=firm_ctx)

    assignment = db.scalar(
        select(ClientAssignment).where(
            ClientAssignment.firm_id == firm_ctx.membership.firm_id,
            ClientAssignment.client_workspace_id == workspace.id,
            ClientAssignment.user_id == user_id,
        )
    )
    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client assignment not found.",
        )

    db.delete(assignment)
    db.flush()

    record_audit_event(
        action="client.unassign",
        resource_type="client_assignment",
        resource_id=str(assignment.id),
        firm_id=firm_ctx.membership.firm_id,
        actor_user_id=firm_ctx.auth.user.id,
        client_workspace_id=workspace.id,
        metadata={"target_user_id": str(user_id)},
        db=db,
    )
    return {"status": "unassigned"}
