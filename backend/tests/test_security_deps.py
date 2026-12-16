import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

import pytest
from fastapi import APIRouter, Depends, FastAPI, Response
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete, select, text
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.orm import Session, sessionmaker

from app.api.deps import (
    AuthContext,
    ClientContext,
    FirmContext,
    get_active_firm_membership,
    get_current_user,
    require_client_access,
    require_firm_admin,
)
from app.core.config import get_settings
from app.core.security import (
    clear_session_cookie,
    generate_session_token,
    hash_password,
    hash_session_token,
    set_session_cookie,
    verify_password,
)
from app.db.session import get_db, set_transaction_tenant_context
from app.models.tenancy import (
    AuditLog,
    ClientAssignment,
    ClientWorkspace,
    Firm,
    FirmMembership,
    FirmRole,
    MembershipStatus,
    User,
    UserSession,
)


def _get_test_db_url() -> str:
    settings = get_settings()
    url = settings.test_database_url or settings.database_url
    if not url:
        pytest.fail("TEST_DATABASE_URL or DATABASE_URL must be configured for PostgreSQL tests.")
    return url


@pytest.fixture(scope="module")
def pg_engine():
    engine = create_engine(_get_test_db_url(), pool_size=2, max_overflow=0, pool_pre_ping=True)
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    yield engine
    engine.dispose()


@pytest.fixture()
def pg_session_factory(pg_engine):
    return sessionmaker(bind=pg_engine, autocommit=False, autoflush=False, expire_on_commit=False)


@pytest.fixture()
def tenancy_fixtures(pg_session_factory):
    """Create isolated two-firm test fixtures in real PostgreSQL and clean up afterward."""
    tag = uuid.uuid4().hex[:8]
    db = pg_session_factory()
    created_user_ids: list[uuid.UUID] = []
    created_firm_ids: list[uuid.UUID] = []

    try:
        firm_a = Firm(name=f"Alpha Firm {tag}", slug=f"alpha-firm-{tag}")
        firm_b = Firm(name=f"Beta Firm {tag}", slug=f"beta-firm-{tag}")
        db.add_all([firm_a, firm_b])
        db.flush()
        created_firm_ids.extend([firm_a.id, firm_b.id])

        owner_a = User(
            email=f"owner-a-{tag}@example.com",
            full_name="Owner Alpha",
            password_hash=hash_password("AlphaPass!123"),
        )
        acct_a = User(
            email=f"acct-a-{tag}@example.com",
            full_name="Accountant Alpha",
            password_hash=hash_password("AcctPass!123"),
        )
        client_user_a = User(
            email=f"client-a-{tag}@example.com",
            full_name="Client User Alpha",
            password_hash=hash_password("ClientPass!123"),
        )
        owner_b = User(
            email=f"owner-b-{tag}@example.com",
            full_name="Owner Beta",
            password_hash=hash_password("BetaPass!123"),
        )
        disabled_user = User(
            email=f"disabled-{tag}@example.com",
            full_name="Disabled User",
            password_hash=hash_password("DisabledPass!123"),
            is_active=False,
        )
        db.add_all([owner_a, acct_a, client_user_a, owner_b, disabled_user])
        db.flush()
        created_user_ids.extend(
            [owner_a.id, acct_a.id, client_user_a.id, owner_b.id, disabled_user.id]
        )

        db.add_all(
            [
                FirmMembership(
                    firm_id=firm_a.id,
                    user_id=owner_a.id,
                    role=FirmRole.OWNER.value,
                    status=MembershipStatus.ACTIVE.value,
                ),
                FirmMembership(
                    firm_id=firm_a.id,
                    user_id=acct_a.id,
                    role=FirmRole.ACCOUNTANT.value,
                    status=MembershipStatus.ACTIVE.value,
                ),
                FirmMembership(
                    firm_id=firm_a.id,
                    user_id=client_user_a.id,
                    role=FirmRole.CLIENT_USER.value,
                    status=MembershipStatus.ACTIVE.value,
                ),
                FirmMembership(
                    firm_id=firm_b.id,
                    user_id=owner_b.id,
                    role=FirmRole.OWNER.value,
                    status=MembershipStatus.ACTIVE.value,
                ),
                FirmMembership(
                    firm_id=firm_a.id,
                    user_id=disabled_user.id,
                    role=FirmRole.ACCOUNTANT.value,
                    status=MembershipStatus.DISABLED.value,
                ),
            ]
        )
        db.flush()

        client_a1 = ClientWorkspace(
            firm_id=firm_a.id,
            name=f"Juniper Transit {tag}",
            gstin="27AABCJ4821K1Z9",
            created_by=owner_a.id,
        )
        client_a2 = ClientWorkspace(
            firm_id=firm_a.id,
            name=f"Meridian Venue {tag}",
            gstin="29AABCM7310D1Z2",
            created_by=owner_a.id,
        )
        client_b1 = ClientWorkspace(
            firm_id=firm_b.id,
            name=f"Cedar Fulfilment {tag}",
            gstin="07AABCC9182F1Z5",
            created_by=owner_b.id,
        )
        db.add_all([client_a1, client_a2, client_b1])
        db.flush()

        # Assign acct_a and client_user_a ONLY to client_a1 (not client_a2)
        db.add_all(
            [
                ClientAssignment(
                    firm_id=firm_a.id,
                    client_workspace_id=client_a1.id,
                    user_id=acct_a.id,
                    assigned_by=owner_a.id,
                ),
                ClientAssignment(
                    firm_id=firm_a.id,
                    client_workspace_id=client_a1.id,
                    user_id=client_user_a.id,
                    assigned_by=owner_a.id,
                ),
            ]
        )
        db.commit()

        yield {
            "firm_a": firm_a,
            "firm_b": firm_b,
            "owner_a": owner_a,
            "acct_a": acct_a,
            "client_user_a": client_user_a,
            "owner_b": owner_b,
            "disabled_user": disabled_user,
            "client_a1": client_a1,
            "client_a2": client_a2,
            "client_b1": client_b1,
        }
    finally:
        db.rollback()
        db.execute(delete(AuditLog).where(AuditLog.firm_id.in_(created_firm_ids)))
        db.execute(delete(AuditLog).where(AuditLog.actor_user_id.in_(created_user_ids)))
        db.execute(delete(UserSession).where(UserSession.user_id.in_(created_user_ids)))
        db.execute(delete(Firm).where(Firm.id.in_(created_firm_ids)))
        db.execute(delete(User).where(User.id.in_(created_user_ids)))
        db.commit()
        db.close()


def _create_session(
    db: Session,
    *,
    user_id: uuid.UUID,
    active_firm_id: uuid.UUID | None,
    active_client_id: uuid.UUID | None = None,
    expires_at: datetime | None = None,
    revoked_at: datetime | None = None,
) -> tuple[str, UserSession]:
    raw_token = generate_session_token()
    session_row = UserSession(
        user_id=user_id,
        active_firm_id=active_firm_id,
        active_client_id=active_client_id,
        token_hash=hash_session_token(raw_token),
        expires_at=expires_at or (datetime.now(UTC) + timedelta(hours=24)),
        revoked_at=revoked_at,
    )
    db.add(session_row)
    db.commit()
    db.refresh(session_row)
    return raw_token, session_row


@pytest.fixture()
def test_client(pg_session_factory):
    """Test FastAPI app mounting routes protected by real Milestone 3 dependencies."""
    app = FastAPI()
    router = APIRouter(prefix="/_test")

    def override_get_db():
        db = pg_session_factory()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    @router.get("/me")
    def me_route(auth: Annotated[AuthContext, Depends(get_current_user)]):
        return {"user_id": str(auth.user.id), "email": auth.user.email}

    @router.get("/active-firm")
    def active_firm_route(firm_ctx: Annotated[FirmContext, Depends(get_active_firm_membership)]):
        return {
            "firm_id": str(firm_ctx.membership.firm_id),
            "role": firm_ctx.membership.role,
        }

    @router.get("/firms/{firm_id}/members")
    def firm_path_route(firm_ctx: Annotated[FirmContext, Depends(get_active_firm_membership)]):
        return {"firm_id": str(firm_ctx.membership.firm_id), "role": firm_ctx.membership.role}

    @router.post("/firms/{firm_id}/admin-action")
    def firm_admin_route(firm_ctx: Annotated[FirmContext, Depends(require_firm_admin)]):
        return {"ok": True, "firm_id": str(firm_ctx.membership.firm_id)}

    @router.get("/clients/{client_id}")
    def client_path_route(client_ctx: Annotated[ClientContext, Depends(require_client_access)]):
        return {
            "client_id": str(client_ctx.client.id),
            "firm_id": str(client_ctx.client.firm_id),
        }

    @router.get("/active-client")
    def active_client_route(client_ctx: Annotated[ClientContext, Depends(require_client_access)]):
        return {"client_id": str(client_ctx.client.id)}

    app.include_router(router)
    with TestClient(app) as client:
        yield client


def test_argon2id_password_hashing_and_verification() -> None:
    hashed = hash_password("StrongPractice!99")
    assert hashed.startswith("$argon2id$")
    assert verify_password("StrongPractice!99", hashed) is True
    assert verify_password("WrongPassword", hashed) is False
    assert verify_password("", hashed) is False
    assert verify_password("StrongPractice!99", "not-a-valid-hash") is False


def test_opaque_session_token_hashing_and_cookie_flags(monkeypatch) -> None:
    raw_token = generate_session_token()
    digest = hash_session_token(raw_token)
    assert len(raw_token) >= 32
    assert len(digest) == 64
    assert raw_token != digest

    response = Response()
    set_session_cookie(response, raw_token)
    cookie_header = response.headers["set-cookie"]
    assert "HttpOnly" in cookie_header
    assert "SameSite=lax" in cookie_header
    assert "Secure" not in cookie_header

    monkeypatch.setenv("APP_ENV", "production")
    get_settings.cache_clear()
    try:
        prod_response = Response()
        set_session_cookie(prod_response, raw_token)
        prod_cookie = prod_response.headers["set-cookie"]
        assert "HttpOnly" in prod_cookie
        assert "Secure" in prod_cookie
        assert "SameSite=lax" in prod_cookie

        cleared = Response()
        clear_session_cookie(cleared)
        assert "Max-Age=0" in cleared.headers["set-cookie"]
    finally:
        monkeypatch.delenv("APP_ENV", raising=False)
        get_settings.cache_clear()


def test_session_expiry_revocation_and_disabled_user(
    pg_session_factory, tenancy_fixtures, test_client: TestClient
) -> None:
    db = pg_session_factory()
    try:
        owner_a = tenancy_fixtures["owner_a"]
        firm_a = tenancy_fixtures["firm_a"]
        disabled_user = tenancy_fixtures["disabled_user"]

        valid_token, _ = _create_session(db, user_id=owner_a.id, active_firm_id=firm_a.id)
        expired_token, _ = _create_session(
            db,
            user_id=owner_a.id,
            active_firm_id=firm_a.id,
            expires_at=datetime.now(UTC) - timedelta(minutes=5),
        )
        revoked_token, _ = _create_session(
            db,
            user_id=owner_a.id,
            active_firm_id=firm_a.id,
            revoked_at=datetime.now(UTC) - timedelta(minutes=1),
        )
        disabled_token, _ = _create_session(db, user_id=disabled_user.id, active_firm_id=firm_a.id)
    finally:
        db.close()

    # Unauthenticated
    assert test_client.get("/_test/me").status_code == 401

    # Valid cookie auth
    cookie_name = get_settings().session_cookie_name
    resp_ok = test_client.get("/_test/me", cookies={cookie_name: valid_token})
    assert resp_ok.status_code == 200
    assert resp_ok.json()["email"] == owner_a.email

    # Expired session
    resp_expired = test_client.get(
        "/_test/me", headers={"Authorization": f"Bearer {expired_token}"}
    )
    assert resp_expired.status_code == 401
    assert "expired" in resp_expired.json()["detail"].lower()

    # Revoked session
    resp_revoked = test_client.get(
        "/_test/me", headers={"Authorization": f"Bearer {revoked_token}"}
    )
    assert resp_revoked.status_code == 401
    assert "revoked" in resp_revoked.json()["detail"].lower()

    # Disabled user
    resp_disabled = test_client.get(
        "/_test/me", headers={"Authorization": f"Bearer {disabled_token}"}
    )
    assert resp_disabled.status_code == 403


def test_role_enforcement_cross_firm_and_unassigned_client_denial(
    pg_session_factory, tenancy_fixtures, test_client: TestClient
) -> None:
    db = pg_session_factory()
    try:
        owner_a = tenancy_fixtures["owner_a"]
        acct_a = tenancy_fixtures["acct_a"]
        client_user_a = tenancy_fixtures["client_user_a"]
        owner_b = tenancy_fixtures["owner_b"]
        firm_a = tenancy_fixtures["firm_a"]
        firm_b = tenancy_fixtures["firm_b"]
        client_a1 = tenancy_fixtures["client_a1"]
        client_a2 = tenancy_fixtures["client_a2"]
        client_b1 = tenancy_fixtures["client_b1"]

        owner_a_tok, _ = _create_session(db, user_id=owner_a.id, active_firm_id=firm_a.id)
        acct_a_tok, _ = _create_session(db, user_id=acct_a.id, active_firm_id=firm_a.id)
        client_user_a_tok, _ = _create_session(
            db, user_id=client_user_a.id, active_firm_id=firm_a.id
        )
        owner_b_tok, _ = _create_session(db, user_id=owner_b.id, active_firm_id=firm_b.id)
    finally:
        db.close()

    # Role enforcement: owner allowed, accountant & client_user denied admin action
    assert (
        test_client.post(
            f"/_test/firms/{firm_a.id}/admin-action",
            headers={"Authorization": f"Bearer {owner_a_tok}"},
        ).status_code
        == 200
    )
    assert (
        test_client.post(
            f"/_test/firms/{firm_a.id}/admin-action",
            headers={"Authorization": f"Bearer {acct_a_tok}"},
        ).status_code
        == 403
    )
    assert (
        test_client.post(
            f"/_test/firms/{firm_a.id}/admin-action",
            headers={"Authorization": f"Bearer {client_user_a_tok}"},
        ).status_code
        == 403
    )

    # Cross-firm denial: Firm B owner cannot access Firm A path or Firm A client
    assert (
        test_client.get(
            f"/_test/firms/{firm_a.id}/members",
            headers={"Authorization": f"Bearer {owner_b_tok}"},
        ).status_code
        == 403
    )
    assert (
        test_client.get(
            f"/_test/clients/{client_a1.id}",
            headers={"Authorization": f"Bearer {owner_b_tok}"},
        ).status_code
        == 403
    )

    # Cross-firm denial: Firm A owner cannot access Firm B client
    assert (
        test_client.get(
            f"/_test/clients/{client_b1.id}",
            headers={"Authorization": f"Bearer {owner_a_tok}"},
        ).status_code
        == 403
    )

    # Owner can access all clients in own firm (a1 and a2)
    assert (
        test_client.get(
            f"/_test/clients/{client_a1.id}",
            headers={"Authorization": f"Bearer {owner_a_tok}"},
        ).status_code
        == 200
    )
    assert (
        test_client.get(
            f"/_test/clients/{client_a2.id}",
            headers={"Authorization": f"Bearer {owner_a_tok}"},
        ).status_code
        == 200
    )

    # Assigned accountant & client_user can access client_a1, denied on unassigned client_a2
    assert (
        test_client.get(
            f"/_test/clients/{client_a1.id}",
            headers={"Authorization": f"Bearer {acct_a_tok}"},
        ).status_code
        == 200
    )
    assert (
        test_client.get(
            f"/_test/clients/{client_a2.id}",
            headers={"Authorization": f"Bearer {acct_a_tok}"},
        ).status_code
        == 403
    )
    assert (
        test_client.get(
            f"/_test/clients/{client_a1.id}",
            headers={"Authorization": f"Bearer {client_user_a_tok}"},
        ).status_code
        == 200
    )
    assert (
        test_client.get(
            f"/_test/clients/{client_a2.id}",
            headers={"Authorization": f"Bearer {client_user_a_tok}"},
        ).status_code
        == 403
    )

    # Spoofed query params / headers cannot override active firm or active client
    spoof_resp = test_client.get(
        f"/_test/active-firm?firm_id={firm_b.id}",
        headers={
            "Authorization": f"Bearer {owner_a_tok}",
            "X-Firm-Id": str(firm_b.id),
        },
    )
    assert spoof_resp.status_code == 200
    assert spoof_resp.json()["firm_id"] == str(firm_a.id)

    # Verify denied attempts persisted in audit_logs
    verify_db = pg_session_factory()
    try:
        denied_rows = verify_db.scalars(
            select(AuditLog).where(
                AuditLog.action == "authz.denied",
                AuditLog.actor_user_id.in_([acct_a.id, owner_b.id]),
            )
        ).all()
        reasons = {row.metadata_json.get("reason") for row in denied_rows}
        assert "insufficient_firm_role" in reasons
        assert "not_a_firm_member" in reasons
        assert "workspace_not_in_firm" in reasons
        assert "unassigned_member" in reasons
    finally:
        verify_db.close()


def test_rls_enforcement_and_no_connection_pool_leakage(pg_engine, tenancy_fixtures) -> None:
    """Verify PostgreSQL RLS isolates rows and transaction-local context never leaks."""
    single_pool_engine = create_engine(_get_test_db_url(), pool_size=1, max_overflow=0)
    factory = sessionmaker(bind=single_pool_engine, autocommit=False, autoflush=False)
    firm_a = tenancy_fixtures["firm_a"]
    firm_b = tenancy_fixtures["firm_b"]
    owner_a = tenancy_fixtures["owner_a"]

    try:
        # 1. Tenant A transaction sees only Firm A workspaces & cannot insert for Firm B
        db1 = factory()
        try:
            set_transaction_tenant_context(db1, firm_id=firm_a.id, user_id=owner_a.id)
            current_role = db1.execute(text("SELECT current_user")).scalar()
            assert current_role == "practice_desk_app"

            visible_clients = db1.scalars(select(ClientWorkspace)).all()
            visible_firm_ids = {c.firm_id for c in visible_clients}
            assert visible_firm_ids == {firm_a.id}

            # Attempt cross-firm insert under Firm A RLS context -> must fail at PostgreSQL level
            db1.add(
                ClientWorkspace(
                    firm_id=firm_b.id,
                    name=f"Injected Cross Firm {uuid.uuid4().hex[:6]}",
                )
            )
            with pytest.raises(ProgrammingError):
                db1.flush()
            db1.rollback()
        finally:
            db1.close()

        # 2. Next checkout from the exact same 1-connection pool must have clean reset context
        db2 = factory()
        try:
            role_after = db2.execute(text("SELECT current_user")).scalar()
            firm_setting_after = db2.execute(
                text("SELECT current_setting('app.current_firm_id', true)")
            ).scalar()
            user_setting_after = db2.execute(
                text("SELECT current_setting('app.current_user_id', true)")
            ).scalar()
            assert role_after != "practice_desk_app"
            assert not firm_setting_after
            assert not user_setting_after
        finally:
            db2.close()
    finally:
        single_pool_engine.dispose()


def test_autonomous_audit_persists_when_main_transaction_rolls_back(
    pg_session_factory, tenancy_fixtures, test_client: TestClient
) -> None:
    """Denied authz event must survive even when the main request DB transaction rolls back."""
    owner_b = tenancy_fixtures["owner_b"]
    firm_a = tenancy_fixtures["firm_a"]
    firm_b = tenancy_fixtures["firm_b"]
    provisional_slug = f"rolled-back-firm-{uuid.uuid4().hex[:8]}"

    db = pg_session_factory()
    try:
        owner_b_tok, _ = _create_session(db, user_id=owner_b.id, active_firm_id=firm_b.id)
    finally:
        db.close()

    # Build a small app sharing test_client's DB where a route writes a provisional firm
    # inside `db`, then triggers `require_firm_admin` / cross-firm denial via dependency.
    app = FastAPI()

    def override_get_db():
        s = pg_session_factory()
        try:
            yield s
            s.commit()
        except Exception:
            s.rollback()
            raise
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db

    @app.post("/_test/rollback/{firm_id}")
    def do_work(
        firm_id: uuid.UUID,
        db: Annotated[Session, Depends(get_db)],
        auth: Annotated[AuthContext, Depends(get_current_user)],
    ):
        db.add(Firm(name="Should Rollback", slug=provisional_slug))
        db.flush()
        # Simulate failed authorization check after main-transaction mutation
        from starlette.requests import Request

        # Force get_active_firm_membership on a synthetic request targeting firm_a
        scope = {
            "type": "http",
            "method": "POST",
            "path": f"/_test/rollback/{firm_id}",
            "path_params": {"firm_id": str(firm_id)},
            "headers": [],
            "query_string": b"",
        }
        get_active_firm_membership(Request(scope), auth=auth, db=db)

    with TestClient(app) as client:
        resp = client.post(
            f"/_test/rollback/{firm_a.id}",
            headers={"Authorization": f"Bearer {owner_b_tok}"},
        )
        assert resp.status_code == 403

    verify_db = pg_session_factory()
    try:
        assert verify_db.scalar(select(Firm).where(Firm.slug == provisional_slug)) is None
        audit = verify_db.scalar(
            select(AuditLog).where(
                AuditLog.action == "authz.denied",
                AuditLog.firm_id == firm_a.id,
                AuditLog.actor_user_id == owner_b.id,
            )
        )
        assert audit is not None
        assert audit.metadata_json.get("reason") == "not_a_firm_member"
    finally:
        verify_db.close()
