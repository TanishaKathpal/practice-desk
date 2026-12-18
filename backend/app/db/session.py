import re
import uuid
from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

_SAFE_ROLE_RE = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_]*$")


@lru_cache
def get_engine(database_url: str | None = None) -> Engine:
    """Create and cache a SQLAlchemy engine from configured DATABASE_URL."""
    settings = get_settings()
    url = database_url or settings.database_url
    if not url:
        raise RuntimeError("DATABASE_URL environment variable is not configured.")
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
    )


def get_session_factory(database_url: str | None = None) -> sessionmaker[Session]:
    """Return a session factory bound to the configured PostgreSQL engine."""
    return sessionmaker(
        bind=get_engine(database_url),
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )


def get_db() -> Generator[Session, None, None]:
    """Yield a transactional database session that rolls back on error."""
    session_factory = get_session_factory()
    db = session_factory()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def set_transaction_tenant_context(
    db: Session,
    *,
    firm_id: uuid.UUID | None = None,
    user_id: uuid.UUID | None = None,
    client_id: uuid.UUID | None = None,
    apply_rls_role: bool = True,
) -> None:
    """Bind transaction-local PostgreSQL tenant and client context."""
    firm_val = str(firm_id) if firm_id is not None else ""
    user_val = str(user_id) if user_id is not None else ""
    client_val = str(client_id) if client_id is not None else ""

    db.execute(
        text("SELECT set_config('app.current_firm_id', :firm_id, true)"),
        {"firm_id": firm_val},
    )
    db.execute(
        text("SELECT set_config('app.current_user_id', :user_id, true)"),
        {"user_id": user_val},
    )
    db.execute(
        text("SELECT set_config('app.current_client_id', :client_id, true)"),
        {"client_id": client_val},
    )

    if apply_rls_role:
        role_name = get_settings().rls_app_role.strip()
        if role_name:
            if not _SAFE_ROLE_RE.match(role_name):
                raise ValueError(f"Unsafe RLS role identifier: {role_name}")
            db.execute(text(f"SET LOCAL ROLE {role_name}"))


def get_autonomous_session(database_url: str | None = None) -> Session:
    """Create a standalone session for durable audit logging outside the request transaction."""
    return get_session_factory(database_url)()
