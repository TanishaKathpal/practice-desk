import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.db.session import get_autonomous_session
from app.models.tenancy import AuditLog


def record_audit_event(
    *,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    firm_id: uuid.UUID | None = None,
    actor_user_id: uuid.UUID | None = None,
    client_workspace_id: uuid.UUID | None = None,
    metadata: dict[str, Any] | None = None,
    database_url: str | None = None,
    db: Session | None = None,
) -> uuid.UUID:
    """Persist an audit event in the supplied or an autonomous transaction."""
    entry = AuditLog(
        firm_id=firm_id,
        actor_user_id=actor_user_id,
        client_workspace_id=client_workspace_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        metadata_json=metadata or {},
    )

    # Use the caller's transaction when supplied.
    if db is not None:
        db.add(entry)
        db.flush()
        return entry.id

    # Otherwise preserve autonomous auditing for security events.
    audit_db = get_autonomous_session(database_url=database_url)
    try:
        audit_db.add(entry)
        audit_db.commit()
        audit_db.refresh(entry)
        return entry.id
    except Exception:
        audit_db.rollback()
        raise
    finally:
        audit_db.close()
