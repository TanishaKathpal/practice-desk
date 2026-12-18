import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import ClientContext, require_client_access
from app.db.session import get_db
from app.models.document import Document
from app.models.job import Job

router = APIRouter(prefix="/api/clients", tags=["jobs"])


class JobOut(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID | None
    document_name: str | None
    job_type: str
    status: str
    attempts: int
    max_attempts: int
    last_error: str | None
    created_at: datetime
    updated_at: datetime
    available_at: datetime
    completed_at: datetime | None


@router.get("/{client_id}/jobs", response_model=list[JobOut])
def list_client_jobs(
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
    db: Annotated[Session, Depends(get_db)],
) -> list[JobOut]:
    """List recent processing jobs for the authorized client workspace."""

    rows = db.execute(
        select(Job, Document.original_filename)
        .outerjoin(
            Document,
            (Document.id == Job.document_id)
            & (Document.firm_id == Job.firm_id)
            & (Document.client_workspace_id == Job.client_workspace_id),
        )
        .where(
            Job.firm_id == client_ctx.membership.firm_id,
            Job.client_workspace_id == client_ctx.client.id,
        )
        .order_by(Job.created_at.desc())
        .limit(100)
    ).all()

    return [
        JobOut(
            id=job.id,
            document_id=job.document_id,
            document_name=document_name,
            job_type=job.job_type,
            status=job.status,
            attempts=job.attempts,
            max_attempts=job.max_attempts,
            last_error=job.last_error,
            created_at=job.created_at,
            updated_at=job.updated_at,
            available_at=job.available_at,
            completed_at=job.completed_at,
        )
        for job, document_name in rows
    ]
