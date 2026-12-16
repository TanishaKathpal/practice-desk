import re
import secrets
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import ADMIN_ROLES, AuthContext
from app.db.session import set_transaction_tenant_context
from app.models.tenancy import (
    ClientAssignment,
    ClientWorkspace,
    Firm,
    FirmMembership,
    MembershipStatus,
    WorkspaceStatus,
)
from app.schemas.tenancy import (
    AuthMeResponse,
    ClientWorkspaceOut,
    FirmMembershipSummaryOut,
    UserOut,
)


def generate_unique_firm_slug(db: Session, name: str) -> str:
    """Create a URL-safe unique slug for a new accounting firm."""
    base = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-") or "practice"
    base = base[:80]
    candidate = base
    for _ in range(5):
        exists = db.scalar(select(Firm.id).where(Firm.slug == candidate))
        if exists is None:
            return candidate
        candidate = f"{base}-{secrets.token_hex(3)}"
    return f"{base}-{uuid.uuid4().hex[:8]}"


def list_accessible_clients(
    db: Session,
    *,
    firm_id: uuid.UUID,
    user_id: uuid.UUID,
    role: str,
) -> list[ClientWorkspace]:
    """Return client workspaces inside `firm_id` that `user_id` is authorized to access."""
    if role in ADMIN_ROLES:
        return list(
            db.scalars(
                select(ClientWorkspace)
                .where(
                    ClientWorkspace.firm_id == firm_id,
                    ClientWorkspace.status == WorkspaceStatus.ACTIVE.value,
                )
                .order_by(ClientWorkspace.name.asc())
            ).all()
        )

    return list(
        db.scalars(
            select(ClientWorkspace)
            .join(
                ClientAssignment,
                (ClientAssignment.client_workspace_id == ClientWorkspace.id)
                & (ClientAssignment.firm_id == ClientWorkspace.firm_id),
            )
            .where(
                ClientWorkspace.firm_id == firm_id,
                ClientWorkspace.status == WorkspaceStatus.ACTIVE.value,
                ClientAssignment.user_id == user_id,
            )
            .order_by(ClientWorkspace.name.asc())
        ).all()
    )


def to_client_out(ws: ClientWorkspace) -> ClientWorkspaceOut:
    return ClientWorkspaceOut(
        id=ws.id,
        firm_id=ws.firm_id,
        name=ws.name,
        gstin=ws.gstin,
        status=ws.status,
        created_at=ws.created_at,
    )


def build_auth_me_response(db: Session, auth: AuthContext) -> AuthMeResponse:
    """Assemble current user, firm memberships, active firm/client, and accessible clients."""
    rows = db.execute(
        select(FirmMembership, Firm)
        .join(Firm, Firm.id == FirmMembership.firm_id)
        .where(
            FirmMembership.user_id == auth.user.id,
            FirmMembership.status == MembershipStatus.ACTIVE.value,
        )
        .order_by(Firm.created_at.asc())
    ).all()

    memberships = [
        FirmMembershipSummaryOut(
            firm_id=firm.id,
            firm_name=firm.name,
            firm_slug=firm.slug,
            role=membership.role,
            status=membership.status,
        )
        for membership, firm in rows
    ]

    active_firm: FirmMembershipSummaryOut | None = None
    if auth.session.active_firm_id is not None:
        active_firm = next(
            (m for m in memberships if m.firm_id == auth.session.active_firm_id),
            None,
        )
    if active_firm is None and memberships:
        active_firm = memberships[0]
        auth.session.active_firm_id = active_firm.firm_id
        auth.session.active_client_id = None
        db.flush()

    accessible_clients: list[ClientWorkspaceOut] = []
    active_client: ClientWorkspaceOut | None = None

    if active_firm is not None:
        set_transaction_tenant_context(
            db,
            firm_id=active_firm.firm_id,
            user_id=auth.user.id,
            apply_rls_role=True,
        )
        raw_clients = list_accessible_clients(
            db,
            firm_id=active_firm.firm_id,
            user_id=auth.user.id,
            role=active_firm.role,
        )
        accessible_clients = [to_client_out(c) for c in raw_clients]

        if auth.session.active_client_id is not None:
            active_client = next(
                (c for c in accessible_clients if c.id == auth.session.active_client_id),
                None,
            )
            if active_client is None:
                auth.session.active_client_id = None
                db.flush()

    return AuthMeResponse(
        user=UserOut(
            id=auth.user.id,
            email=auth.user.email,
            full_name=auth.user.full_name,
            is_active=auth.user.is_active,
        ),
        memberships=memberships,
        active_firm=active_firm,
        active_client=active_client,
        accessible_clients=accessible_clients,
    )
