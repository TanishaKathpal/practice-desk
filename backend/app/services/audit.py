import uuid
from typing import Any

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
) -> uuid.UUID:
    """Persist an audit log entry in an autonomous transaction.

    Because this uses its own short-lived database session and commits immediately,
    security events (such as `authz.denied`) remain recorded even when the caller's
    main request transaction rolls back.
    """
    audit_db = get_autonomous_session(database_url=database_url)
    try:
        entry = AuditLog(
            firm_id=firm_id,
            actor_user_id=actor_user_id,
            client_workspace_id=client_workspace_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            metadata_json=metadata or {},
        )
        audit_db.add(entry)
        audit_db.commit()
        audit_db.refresh(entry)
        return entry.id
    except Exception:
        audit_db.rollback()
        raise
    finally:
        audit_db.close()
