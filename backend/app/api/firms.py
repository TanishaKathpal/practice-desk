import secrets
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import (
    AuthContext,
    FirmContext,
    get_active_firm_membership,
    get_current_user,
    require_firm_admin,
)
from app.core.security import hash_password
from app.db.session import get_db
from app.models.tenancy import (
    Firm,
    FirmMembership,
    FirmRole,
    MembershipStatus,
    User,
)
from app.schemas.tenancy import (
    AddFirmMemberRequest,
    CreateFirmRequest,
    FirmMemberOut,
    FirmOut,
    UpdateFirmMemberRequest,
)
from app.services.audit import record_audit_event
from app.services.tenancy import generate_unique_firm_slug

router = APIRouter(prefix="/api/firms", tags=["firms"])


@router.get("", response_model=list[FirmOut])
def list_my_firms(
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[FirmOut]:
    """List only the accounting firms where the authenticated user has an active membership."""
    rows = db.execute(
        select(Firm, FirmMembership)
        .join(FirmMembership, FirmMembership.firm_id == Firm.id)
        .where(
            FirmMembership.user_id == auth.user.id,
            FirmMembership.status == MembershipStatus.ACTIVE.value,
        )
        .order_by(Firm.created_at.asc())
    ).all()

    return [
        FirmOut(
            id=firm.id,
            name=firm.name,
            slug=firm.slug,
            role=membership.role,
            status=membership.status,
            created_at=firm.created_at,
        )
        for firm, membership in rows
    ]


@router.post("", response_model=FirmOut, status_code=status.HTTP_201_CREATED)
def create_firm(
    payload: CreateFirmRequest,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> FirmOut:
    """Create a new isolated accounting firm with the authenticated user as owner."""
    firm = Firm(
        name=payload.name,
        slug=generate_unique_firm_slug(db, payload.name),
    )
    db.add(firm)
    db.flush()

    membership = FirmMembership(
        firm_id=firm.id,
        user_id=auth.user.id,
        role=FirmRole.OWNER.value,
        status=MembershipStatus.ACTIVE.value,
    )
    db.add(membership)

    auth.session.active_firm_id = firm.id
    auth.session.active_client_id = None
    db.flush()

    record_audit_event(
        action="firm.create",
        resource_type="firm",
        resource_id=str(firm.id),
        firm_id=firm.id,
        actor_user_id=auth.user.id,
        metadata={"name": firm.name},
        db=db,
    )

    return FirmOut(
        id=firm.id,
        name=firm.name,
        slug=firm.slug,
        role=membership.role,
        status=membership.status,
        created_at=firm.created_at,
    )


@router.get("/{firm_id}/members", response_model=list[FirmMemberOut])
def list_firm_members(
    firm_ctx: Annotated[FirmContext, Depends(get_active_firm_membership)],
    db: Annotated[Session, Depends(get_db)],
) -> list[FirmMemberOut]:
    """List members belonging to the authorized firm."""
    rows = db.execute(
        select(FirmMembership, User)
        .join(User, User.id == FirmMembership.user_id)
        .where(FirmMembership.firm_id == firm_ctx.membership.firm_id)
        .order_by(FirmMembership.created_at.asc())
    ).all()

    return [
        FirmMemberOut(
            membership_id=membership.id,
            firm_id=membership.firm_id,
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=membership.role,
            status=membership.status,
            created_at=membership.created_at,
        )
        for membership, user in rows
    ]


@router.post(
    "/{firm_id}/members",
    response_model=FirmMemberOut,
    status_code=status.HTTP_201_CREATED,
)
def add_firm_member(
    payload: AddFirmMemberRequest,
    firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> FirmMemberOut:
    """Add an existing or newly provisioned user to the authorized firm."""
    if payload.role == FirmRole.OWNER and firm_ctx.membership.role != FirmRole.OWNER.value:
        record_audit_event(
            action="authz.denied",
            resource_type="firm_membership",
            firm_id=firm_ctx.membership.firm_id,
            actor_user_id=firm_ctx.auth.user.id,
            metadata={"reason": "only_owner_can_grant_owner"},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a firm owner can add another owner.",
        )

    user = db.scalar(select(User).where(func.lower(User.email) == payload.email))
    if user is None:
        if not payload.full_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="full_name is required when provisioning a new user.",
            )
        initial_password = payload.password or secrets.token_urlsafe(24)
        user = User(
            email=payload.email,
            full_name=payload.full_name.strip(),
            password_hash=hash_password(initial_password),
            is_active=True,
        )
        db.add(user)
        db.flush()

    existing_membership = db.scalar(
        select(FirmMembership).where(
            FirmMembership.firm_id == firm_ctx.membership.firm_id,
            FirmMembership.user_id == user.id,
        )
    )
    if existing_membership is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this firm.",
        )

    membership = FirmMembership(
        firm_id=firm_ctx.membership.firm_id,
        user_id=user.id,
        role=payload.role.value,
        status=MembershipStatus.ACTIVE.value,
    )
    db.add(membership)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this firm.",
        ) from exc

    record_audit_event(
        action="member.add",
        resource_type="firm_membership",
        resource_id=str(membership.id),
        firm_id=firm_ctx.membership.firm_id,
        actor_user_id=firm_ctx.auth.user.id,
        metadata={"target_user_id": str(user.id), "role": membership.role},
    )

    return FirmMemberOut(
        membership_id=membership.id,
        firm_id=membership.firm_id,
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=membership.role,
        status=membership.status,
        created_at=membership.created_at,
    )


@router.patch("/{firm_id}/members/{user_id}", response_model=FirmMemberOut)
def update_firm_member(
    user_id: uuid.UUID,
    payload: UpdateFirmMemberRequest,
    firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> FirmMemberOut:
    """Update a firm member's role or status within the authorized firm."""
    row = db.execute(
        select(FirmMembership, User)
        .join(User, User.id == FirmMembership.user_id)
        .where(
            FirmMembership.firm_id == firm_ctx.membership.firm_id,
            FirmMembership.user_id == user_id,
        )
    ).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Firm member not found.",
        )

    membership, user = row

    if (
        membership.role == FirmRole.OWNER.value or payload.role == FirmRole.OWNER
    ) and firm_ctx.membership.role != FirmRole.OWNER.value:
        record_audit_event(
            action="authz.denied",
            resource_type="firm_membership",
            resource_id=str(membership.id),
            firm_id=firm_ctx.membership.firm_id,
            actor_user_id=firm_ctx.auth.user.id,
            metadata={"reason": "only_owner_can_modify_owner"},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a firm owner can modify an owner role.",
        )

    if membership.role == FirmRole.OWNER.value and (
        (payload.role is not None and payload.role != FirmRole.OWNER)
        or (payload.status is not None and payload.status != MembershipStatus.ACTIVE)
    ):
        other_active_owners = db.scalars(
            select(FirmMembership.id).where(
                FirmMembership.firm_id == firm_ctx.membership.firm_id,
                FirmMembership.role == FirmRole.OWNER.value,
                FirmMembership.status == MembershipStatus.ACTIVE.value,
                FirmMembership.user_id != user_id,
            )
        ).all()
        if not other_active_owners:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot demote or disable the last active owner of the firm.",
            )

    if payload.role is not None:
        membership.role = payload.role.value
    if payload.status is not None:
        membership.status = payload.status.value

    db.flush()

    record_audit_event(
        action="member.update",
        resource_type="firm_membership",
        resource_id=str(membership.id),
        firm_id=firm_ctx.membership.firm_id,
        actor_user_id=firm_ctx.auth.user.id,
        metadata={
            "target_user_id": str(user_id),
            "role": membership.role,
            "status": membership.status,
        },
    )

    return FirmMemberOut(
        membership_id=membership.id,
        firm_id=membership.firm_id,
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=membership.role,
        status=membership.status,
        created_at=membership.created_at,
    )
