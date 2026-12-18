import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.db.session import get_db
from app.main import app


@pytest.fixture(scope="module")
def pg_engine():
    settings = get_settings()
    url = settings.test_database_url or settings.database_url
    if not url:
        pytest.fail("TEST_DATABASE_URL or DATABASE_URL must be configured.")

    engine = create_engine(url, pool_size=2, max_overflow=0, pool_pre_ping=True)
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))

    yield engine
    engine.dispose()


@pytest.fixture()
def pg_session_factory(pg_engine):
    return sessionmaker(
        bind=pg_engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )


def test_signup_login_me_and_logout(pg_session_factory):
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

    try:
        with TestClient(app) as client:
            email = f"api-test-{uuid.uuid4().hex[:8]}@example.com"

            signup = client.post(
                "/api/auth/signup",
                json={
                    "email": email,
                    "password": "StrongPass!123",
                    "full_name": "API Test User",
                    "firm_name": "API Test Firm",
                },
            )
            assert signup.status_code == 201
            data = signup.json()
            assert data["user"]["email"] == email
            assert data["active_firm"]["role"] == "owner"

            me = client.get("/api/auth/me")
            assert me.status_code == 200
            assert me.json()["user"]["email"] == email

            login = client.post(
                "/api/auth/login",
                json={
                    "email": email,
                    "password": "StrongPass!123",
                },
            )
            assert login.status_code == 200

            logout = client.post("/api/auth/logout")
            assert logout.status_code == 200
            assert logout.json()["status"] == "logged_out"

            me_after_logout = client.get("/api/auth/me")
            assert me_after_logout.status_code == 401
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_firm_client_creation_and_switching(pg_session_factory):
    app.dependency_overrides[get_db] = lambda: None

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

    try:
        with TestClient(app) as client:
            email = f"workspace-{uuid.uuid4().hex[:8]}@example.com"

            signup = client.post(
                "/api/auth/signup",
                json={
                    "email": email,
                    "password": "StrongPass!123",
                    "full_name": "Workspace Test User",
                    "firm_name": "Workspace Test Firm",
                },
            )
            assert signup.status_code == 201
            firm_id = signup.json()["active_firm"]["firm_id"]

            firm_response = client.post(
                "/api/firms",
                json={"name": "Second Workspace Firm"},
            )
            assert firm_response.status_code == 201
            second_firm_id = firm_response.json()["id"]

            client_response = client.post(
                "/api/clients",
                json={"name": "Integration Test Client"},
            )
            assert client_response.status_code == 201
            client_id = client_response.json()["id"]

            switch_firm = client.post(
                "/api/auth/switch-firm",
                json={"firm_id": firm_id},
            )
            assert switch_firm.status_code == 200
            assert switch_firm.json()["active_firm"]["firm_id"] == firm_id

            switch_back = client.post(
                "/api/auth/switch-firm",
                json={"firm_id": second_firm_id},
            )
            assert switch_back.status_code == 200
            assert switch_back.json()["active_client"] is None

            switch_client = client.post(
                "/api/auth/switch-client",
                json={"client_id": client_id},
            )
            assert switch_client.status_code == 200
            assert switch_client.json()["active_client"]["id"] == client_id
    finally:
        app.dependency_overrides.pop(get_db, None)
