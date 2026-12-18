from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import ADMIN_ROLES, AuthContext, get_current_user
from app.core.security import (
    clear_session_cookie,
    compute_session_expiry,
    generate_session_token,
    hash_password,
    hash_session_token,
    set_session_cookie,
    verify_password,
)
from app.db.session import get_db, set_transaction_tenant_context
from app.models.tenancy import (
    ClientAssignment,
    ClientWorkspace,
    Firm,
    FirmMembership,
    FirmRole,
    MembershipStatus,
    User,
    UserSession,
)
from app.schemas.tenancy import (
    AuthMeResponse,
    LoginRequest,
    SignupRequest,
    SwitchClientRequest,
    SwitchFirmRequest,
)
from app.services.audit import record_audit_event
from app.services.tenancy import build_auth_me_response, generate_unique_firm_slug

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/signup", response_model=AuthMeResponse, status_code=status.HTTP_201_CREATED)
def signup(
    payload: SignupRequest,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> AuthMeResponse:
    """Register a user and create a new isolated accounting firm with the user as owner."""
    existing = db.scalar(select(User).where(func.lower(User.email) == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    firm = Firm(
        name=payload.firm_name,
        slug=generate_unique_firm_slug(db, payload.firm_name),
    )
    db.add_all([user, firm])
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to register account due to a duplicate email or firm identifier.",
        ) from exc

    membership = FirmMembership(
        firm_id=firm.id,
        user_id=user.id,
        role=FirmRole.OWNER.value,
        status=MembershipStatus.ACTIVE.value,
    )
    db.add(membership)
    db.flush()

    raw_token = generate_session_token()
    session_row = UserSession(
        user_id=user.id,
        active_firm_id=firm.id,
        active_client_id=None,
        token_hash=hash_session_token(raw_token),
        expires_at=compute_session_expiry(),
    )
    db.add(session_row)
    db.flush()

    set_session_cookie(response, raw_token)
    auth_ctx = AuthContext(user=user, session=session_row)
    me_payload = build_auth_me_response(db, auth_ctx)

    record_audit_event(
        action="auth.signup",
        resource_type="firm",
        resource_id=str(firm.id),
        firm_id=firm.id,
        actor_user_id=user.id,
        metadata={"email": user.email, "firm_name": firm.name},
        db=db,
    )
    return me_payload


@router.post("/login", response_model=AuthMeResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> AuthMeResponse:
    """Authenticate an existing user and create a server-side session."""
    user = db.scalar(select(User).where(func.lower(User.email) == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        record_audit_event(
            action="auth.login_failed",
            resource_type="user",
            actor_user_id=user.id if user else None,
            metadata={"email": payload.email},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        record_audit_event(
            action="authz.denied",
            resource_type="user",
            resource_id=str(user.id),
            actor_user_id=user.id,
            metadata={"reason": "user_disabled"},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled.",
        )

    first_membership = db.scalar(
        select(FirmMembership)
        .join(Firm, Firm.id == FirmMembership.firm_id)
        .where(
            FirmMembership.user_id == user.id,
            FirmMembership.status == MembershipStatus.ACTIVE.value,
        )
        .order_by(Firm.created_at.asc())
    )

    raw_token = generate_session_token()
    session_row = UserSession(
        user_id=user.id,
        active_firm_id=first_membership.firm_id if first_membership else None,
        active_client_id=None,
        token_hash=hash_session_token(raw_token),
        expires_at=compute_session_expiry(),
    )
    db.add(session_row)
    db.flush()

    set_session_cookie(response, raw_token)
    auth_ctx = AuthContext(user=user, session=session_row)
    me_payload = build_auth_me_response(db, auth_ctx)

    record_audit_event(
        action="auth.login",
        resource_type="user_session",
        resource_id=str(session_row.id),
        firm_id=session_row.active_firm_id,
        actor_user_id=user.id,
        metadata={"email": user.email},
    )
    return me_payload


@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(
    response: Response,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    """Revoke the active server-side session and clear the session cookie."""
    auth.session.revoked_at = datetime.now(UTC)
    db.flush()
    clear_session_cookie(response)

    record_audit_event(
        action="auth.logout",
        resource_type="user_session",
        resource_id=str(auth.session.id),
        firm_id=auth.session.active_firm_id,
        actor_user_id=auth.user.id,
    )
    return {"status": "logged_out"}


@router.get("/me", response_model=AuthMeResponse)
def get_me(
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthMeResponse:
    """Return current user, active firm, firm memberships, and accessible clients."""
    return build_auth_me_response(db, auth)


@router.post("/switch-firm", response_model=AuthMeResponse)
def switch_firm(
    payload: SwitchFirmRequest,
    request: Request,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthMeResponse:
    """Switch active firm context after membership verification and clear active client."""
    membership = db.scalar(
        select(FirmMembership).where(
            FirmMembership.firm_id == payload.firm_id,
            FirmMembership.user_id == auth.user.id,
            FirmMembership.status == MembershipStatus.ACTIVE.value,
        )
    )
    if membership is None:
        record_audit_event(
            action="authz.denied",
            resource_type="firm",
            resource_id=str(payload.firm_id),
            firm_id=payload.firm_id,
            actor_user_id=auth.user.id,
            metadata={"reason": "not_a_firm_member", "path": request.url.path},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied for this firm.",
        )

    auth.session.active_firm_id = membership.firm_id
    auth.session.active_client_id = None
    db.flush()

    record_audit_event(
        action="auth.switch_firm",
        resource_type="firm",
        resource_id=str(membership.firm_id),
        firm_id=membership.firm_id,
        actor_user_id=auth.user.id,
    )
    return build_auth_me_response(db, auth)


@router.post("/switch-client", response_model=AuthMeResponse)
def switch_client(
    payload: SwitchClientRequest,
    request: Request,
    auth: Annotated[AuthContext, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthMeResponse:
    """Switch active client workspace within the active firm after access verification."""
    if auth.session.active_firm_id is None:
        record_audit_event(
            action="authz.denied",
            resource_type="client_workspace",
            resource_id=str(payload.client_id),
            actor_user_id=auth.user.id,
            metadata={"reason": "no_active_firm", "path": request.url.path},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No active firm selected.",
        )

    membership = db.scalar(
        select(FirmMembership).where(
            FirmMembership.firm_id == auth.session.active_firm_id,
            FirmMembership.user_id == auth.user.id,
            FirmMembership.status == MembershipStatus.ACTIVE.value,
        )
    )
    if membership is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active firm membership required.",
        )

    set_transaction_tenant_context(
        db,
        firm_id=membership.firm_id,
        user_id=auth.user.id,
        apply_rls_role=True,
    )

    workspace = db.scalar(
        select(ClientWorkspace).where(
            ClientWorkspace.id == payload.client_id,
            ClientWorkspace.firm_id == membership.firm_id,
        )
    )
    if workspace is None:
        record_audit_event(
            action="authz.denied",
            resource_type="client_workspace",
            resource_id=str(payload.client_id),
            firm_id=membership.firm_id,
            actor_user_id=auth.user.id,
            client_workspace_id=payload.client_id,
            metadata={"reason": "workspace_not_in_firm", "path": request.url.path},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied for this client workspace.",
        )

    if membership.role not in ADMIN_ROLES:
        assignment = db.scalar(
            select(ClientAssignment).where(
                ClientAssignment.firm_id == membership.firm_id,
                ClientAssignment.client_workspace_id == workspace.id,
                ClientAssignment.user_id == auth.user.id,
            )
        )
        if assignment is None:
            record_audit_event(
                action="authz.denied",
                resource_type="client_workspace",
                resource_id=str(workspace.id),
                firm_id=membership.firm_id,
                actor_user_id=auth.user.id,
                client_workspace_id=workspace.id,
                metadata={"reason": "unassigned_member", "path": request.url.path},
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not assigned to this client workspace.",
            )

    auth.session.active_client_id = workspace.id
    db.flush()

    record_audit_event(
        action="auth.switch_client",
        resource_type="client_workspace",
        resource_id=str(workspace.id),
        firm_id=membership.firm_id,
        actor_user_id=auth.user.id,
        client_workspace_id=workspace.id,
    )
    return build_auth_me_response(db, auth)
