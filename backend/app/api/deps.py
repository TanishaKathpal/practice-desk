import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_session_token
from app.db.session import get_db, set_transaction_tenant_context
from app.models.tenancy import (
    ClientAssignment,
    ClientWorkspace,
    FirmMembership,
    FirmRole,
    MembershipStatus,
    User,
    UserSession,
)
from app.services.audit import record_audit_event

ADMIN_ROLES = frozenset({FirmRole.OWNER.value, FirmRole.ADMIN.value})


@dataclass(frozen=True)
class AuthContext:
    """Authenticated user and active server-side session."""

    user: User
    session: UserSession


@dataclass(frozen=True)
class FirmContext:
    """Verified firm membership for the current request."""

    auth: AuthContext
    membership: FirmMembership


@dataclass(frozen=True)
class ClientContext:
    """Verified firm membership and client workspace access."""

    auth: AuthContext
    membership: FirmMembership
    client: ClientWorkspace


def _extract_raw_token(request: Request) -> str | None:
    """Extract session token from HttpOnly cookie or Bearer Authorization header."""
    settings = get_settings()
    cookie_token = request.cookies.get(settings.session_cookie_name)
    if cookie_token:
        return cookie_token.strip()

    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            return token
    return None


def _parse_uuid_path_param(request: Request, name: str) -> uuid.UUID | None:
    raw_value = request.path_params.get(name)
    if raw_value is None:
        return None
    try:
        return uuid.UUID(str(raw_value))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {name} identifier.",
        ) from exc


def get_current_user(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> AuthContext:
    """Authenticate request via opaque session token and verify expiry/revocation."""
    raw_token = _extract_raw_token(request)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    token_digest = hash_session_token(raw_token)
    now = datetime.now(UTC)

    row = db.execute(
        select(UserSession, User)
        .join(User, User.id == UserSession.user_id)
        .where(UserSession.token_hash == token_digest)
    ).first()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid session.",
        )

    user_session, user = row

    if user_session.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been revoked.",
        )

    expires_at = user_session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled.",
        )

    user_session.last_seen_at = now
    db.flush()

    return AuthContext(user=user, session=user_session)


def get_active_firm_membership(
    request: Request,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> FirmContext:
    """Verify active firm membership and bind transaction-scoped PostgreSQL RLS context.

    Target firm ID is taken from `{firm_id}` path parameter if present on the route,
    otherwise from the server-stored `session.active_firm_id`. Frontend-supplied headers
    or query parameters are never trusted.
    """
    path_firm_id = _parse_uuid_path_param(request, "firm_id")
    target_firm_id = path_firm_id or auth.session.active_firm_id

    if target_firm_id is None:
        record_audit_event(
            action="authz.denied",
            resource_type="firm",
            actor_user_id=auth.user.id,
            metadata={"reason": "no_active_firm", "path": request.url.path},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No active firm selected.",
        )

    membership = db.scalar(
        select(FirmMembership).where(
            FirmMembership.firm_id == target_firm_id,
            FirmMembership.user_id == auth.user.id,
            FirmMembership.status == MembershipStatus.ACTIVE.value,
        )
    )

    if membership is None:
        record_audit_event(
            action="authz.denied",
            resource_type="firm",
            resource_id=str(target_firm_id),
            firm_id=target_firm_id,
            actor_user_id=auth.user.id,
            metadata={"reason": "not_a_firm_member", "path": request.url.path},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied for this firm.",
        )

    set_transaction_tenant_context(
        db,
        firm_id=membership.firm_id,
        user_id=auth.user.id,
        apply_rls_role=True,
    )

    return FirmContext(auth=auth, membership=membership)


def require_firm_admin(
    request: Request,
    firm_ctx: Annotated[FirmContext, Depends(get_active_firm_membership)],
) -> FirmContext:
    """Ensure the authenticated firm member holds an owner or admin role."""
    if firm_ctx.membership.role not in ADMIN_ROLES:
        record_audit_event(
            action="authz.denied",
            resource_type="firm_admin",
            resource_id=str(firm_ctx.membership.firm_id),
            firm_id=firm_ctx.membership.firm_id,
            actor_user_id=firm_ctx.auth.user.id,
            metadata={
                "reason": "insufficient_firm_role",
                "role": firm_ctx.membership.role,
                "path": request.url.path,
            },
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Firm owner or admin privileges required.",
        )
    return firm_ctx


def require_client_access(
    request: Request,
    firm_ctx: Annotated[FirmContext, Depends(get_active_firm_membership)],
    db: Annotated[Session, Depends(get_db)],
) -> ClientContext:
    """Verify target client workspace and bind client-scoped RLS context.

    Firm owners and admins can access all workspaces inside their own firm.
    Accountants and client users must have an explicit ClientAssignment row.
    """
    path_client_id = _parse_uuid_path_param(request, "client_id")
    target_client_id = path_client_id or firm_ctx.auth.session.active_client_id

    if target_client_id is None:
        record_audit_event(
            action="authz.denied",
            resource_type="client_workspace",
            firm_id=firm_ctx.membership.firm_id,
            actor_user_id=firm_ctx.auth.user.id,
            metadata={"reason": "no_active_client", "path": request.url.path},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No active client workspace selected.",
        )

    workspace = db.scalar(
        select(ClientWorkspace).where(
            ClientWorkspace.id == target_client_id,
            ClientWorkspace.firm_id == firm_ctx.membership.firm_id,
        )
    )

    if workspace is None:
        record_audit_event(
            action="authz.denied",
            resource_type="client_workspace",
            resource_id=str(target_client_id),
            firm_id=firm_ctx.membership.firm_id,
            actor_user_id=firm_ctx.auth.user.id,
            client_workspace_id=target_client_id,
            metadata={"reason": "workspace_not_in_firm", "path": request.url.path},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied for this client workspace.",
        )

    if firm_ctx.membership.role not in ADMIN_ROLES:
        assignment = db.scalar(
            select(ClientAssignment).where(
                ClientAssignment.firm_id == firm_ctx.membership.firm_id,
                ClientAssignment.client_workspace_id == workspace.id,
                ClientAssignment.user_id == firm_ctx.auth.user.id,
            )
        )

        if assignment is None:
            record_audit_event(
                action="authz.denied",
                resource_type="client_workspace",
                resource_id=str(workspace.id),
                firm_id=firm_ctx.membership.firm_id,
                actor_user_id=firm_ctx.auth.user.id,
                client_workspace_id=workspace.id,
                metadata={
                    "reason": "unassigned_member",
                    "role": firm_ctx.membership.role,
                    "path": request.url.path,
                },
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not assigned to this client workspace.",
            )

    # IMPORTANT: Bind client context for ALL authorized users,
    # including firm owners and admins.
    set_transaction_tenant_context(
        db,
        firm_id=firm_ctx.membership.firm_id,
        user_id=firm_ctx.auth.user.id,
        client_id=workspace.id,
        apply_rls_role=True,
    )

    return ClientContext(
        auth=firm_ctx.auth,
        membership=firm_ctx.membership,
        client=workspace,
    )
