# import uuid
# from pathlib import Path
# from typing import Annotated

# from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
# from pydantic import BaseModel, ConfigDict
# from sqlalchemy import select
# from sqlalchemy.exc import IntegrityError
# from sqlalchemy.orm import Session

# from app.api.deps import ClientContext, require_client_access
# from app.core.config import get_settings
# from app.db.session import get_db
# from app.models.document import Document, DocumentStatus
# from app.models.job import Job, JobStatus, JobType
# from app.services.audit import record_audit_event
# from app.services.document_storage import save_document

# router = APIRouter(prefix="/api/clients", tags=["documents"])


# class DocumentOut(BaseModel):
#     model_config = ConfigDict(from_attributes=True)

#     id: uuid.UUID
#     client_workspace_id: uuid.UUID
#     original_filename: str
#     content_type: str
#     file_size: int
#     status: str
#     page_count: int | None
#     created_at: object


# @router.post(
#     "/{client_id}/documents",
#     response_model=DocumentOut,
#     status_code=status.HTTP_201_CREATED,
# )
# def upload_document(
#     client_ctx: Annotated[ClientContext, Depends(require_client_access)],
#     db: Annotated[Session, Depends(get_db)],
#     file: Annotated[UploadFile, File(...)],
# ) -> DocumentOut:
#     """Upload a validated document into an authorized client workspace."""

#     settings = get_settings()
#     firm_id = client_ctx.membership.firm_id
#     client_id = client_ctx.client.id
#     user_id = client_ctx.auth.user.id

#     content_type = (file.content_type or "").lower().split(";")[0].strip()

#     filename = (file.filename or "document").replace("\\", "/").rsplit("/", 1)[-1]
#     filename = filename[:255] or "document"

#     stored = None

#     try:
#         stored = save_document(
#             file.file,
#             content_type=content_type,
#             storage_dir=settings.document_storage_dir,
#             max_size_bytes=settings.max_upload_size_bytes,
#         )

#         existing = db.scalar(
#             select(Document.id).where(
#                 Document.firm_id == firm_id,
#                 Document.client_workspace_id == client_id,
#                 Document.sha256 == stored.sha256,
#             )
#         )

#         if existing is not None:
#             Path(settings.document_storage_dir, stored.storage_key).unlink(
#                 missing_ok=True
#             )
#             raise HTTPException(
#                 status_code=status.HTTP_409_CONFLICT,
#                 detail="This document has already been uploaded to this client.",
#             )

#         document = Document(
#             firm_id=firm_id,
#             client_workspace_id=client_id,
#             uploaded_by=user_id,
#             original_filename=filename,
#             storage_key=stored.storage_key,
#             content_type=content_type,
#             file_size=stored.file_size,
#             sha256=stored.sha256,
#             status=DocumentStatus.QUEUED.value,
#         )

#         db.add(document)
#         db.flush()

#         job = Job(
#             firm_id=firm_id,
#             client_workspace_id=client_id,
#             document_id=document.id,
#             created_by=user_id,
#             job_type=JobType.PROCESS_DOCUMENT.value,
#             status=JobStatus.QUEUED.value,
#             payload={"document_id": str(document.id)},
#         )

#         db.add(job)

#         record_audit_event(
#             action="document.upload",
#             resource_type="document",
#             resource_id=str(document.id),
#             firm_id=firm_id,
#             actor_user_id=user_id,
#             client_workspace_id=client_id,
#             metadata={
#                 "filename": filename,
#                 "file_size": stored.file_size,
#                 "content_type": content_type,
#                 "job_id": str(job.id),
#             },
#             db=db,
#         )

#         db.flush()

#         # Commit here so a database failure can trigger storage cleanup.
#         db.commit()

#         db.refresh(document)

#         return DocumentOut.model_validate(document)

#     except IntegrityError as exc:
#         db.rollback()

#         if stored is not None:
#             Path(settings.document_storage_dir, stored.storage_key).unlink(
#                 missing_ok=True
#             )

#         raise HTTPException(
#             status_code=status.HTTP_409_CONFLICT,
#             detail="This document may already exist for this client.",
#         ) from exc

#     except Exception:
#         db.rollback()

#         if stored is not None:
#             Path(settings.document_storage_dir, stored.storage_key).unlink(
#                 missing_ok=True
#             )

#         raise

#     finally:
#         file.file.close()


import uuid
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import ClientContext, require_client_access
from app.core.config import get_settings
from app.db.session import get_db
from app.models.document import Document, DocumentStatus
from app.models.job import Job, JobStatus, JobType
from app.services.audit import record_audit_event
from app.services.document_storage import save_document

router = APIRouter(prefix="/api/clients", tags=["documents"])


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    client_workspace_id: uuid.UUID
    original_filename: str
    content_type: str
    file_size: int
    status: str
    page_count: int | None
    created_at: datetime


class DocumentDetailOut(DocumentOut):
    extracted_data: dict
    error_message: str | None
    processed_at: datetime | None


class ReviewCorrections(BaseModel):
    """Accountant corrections to extracted invoice fields."""

    fields: dict[str, str] = Field(default_factory=dict)


@router.post(
    "/{client_id}/documents",
    response_model=DocumentOut,
    status_code=status.HTTP_201_CREATED,
)
def upload_document(
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
    db: Annotated[Session, Depends(get_db)],
    file: Annotated[UploadFile, File(...)],
) -> DocumentOut:
    """Upload a validated document into an authorized client workspace."""

    settings = get_settings()
    firm_id = client_ctx.membership.firm_id
    client_id = client_ctx.client.id
    user_id = client_ctx.auth.user.id

    content_type = (file.content_type or "").lower().split(";")[0].strip()

    filename = (file.filename or "document").replace("\\", "/").rsplit("/", 1)[-1]
    filename = filename[:255] or "document"

    stored = None

    try:
        stored = save_document(
            file.file,
            content_type=content_type,
            storage_dir=settings.document_storage_dir,
            max_size_bytes=settings.max_upload_size_bytes,
        )

        existing = db.scalar(
            select(Document.id).where(
                Document.firm_id == firm_id,
                Document.client_workspace_id == client_id,
                Document.sha256 == stored.sha256,
            )
        )

        if existing is not None:
            Path(settings.document_storage_dir, stored.storage_key).unlink(missing_ok=True)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This document has already been uploaded to this client.",
            )

        document = Document(
            firm_id=firm_id,
            client_workspace_id=client_id,
            uploaded_by=user_id,
            original_filename=filename,
            storage_key=stored.storage_key,
            content_type=content_type,
            file_size=stored.file_size,
            sha256=stored.sha256,
            status=DocumentStatus.QUEUED.value,
        )

        db.add(document)
        db.flush()

        job = Job(
            firm_id=firm_id,
            client_workspace_id=client_id,
            document_id=document.id,
            created_by=user_id,
            job_type=JobType.PROCESS_DOCUMENT.value,
            status=JobStatus.QUEUED.value,
            payload={"document_id": str(document.id)},
        )

        db.add(job)

        record_audit_event(
            action="document.upload",
            resource_type="document",
            resource_id=str(document.id),
            firm_id=firm_id,
            actor_user_id=user_id,
            client_workspace_id=client_id,
            metadata={
                "filename": filename,
                "file_size": stored.file_size,
                "content_type": content_type,
                "job_id": str(job.id),
            },
            db=db,
        )

        db.flush()
        db.commit()
        db.refresh(document)

        return DocumentOut.model_validate(document)

    except IntegrityError as exc:
        db.rollback()

        if stored is not None:
            Path(settings.document_storage_dir, stored.storage_key).unlink(missing_ok=True)

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This document may already exist for this client.",
        ) from exc

    except Exception:
        db.rollback()

        if stored is not None:
            Path(settings.document_storage_dir, stored.storage_key).unlink(missing_ok=True)

        raise

    finally:
        file.file.close()


@router.get(
    "/{client_id}/documents",
    response_model=list[DocumentOut],
)
def list_documents(
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
    db: Annotated[Session, Depends(get_db)],
) -> list[DocumentOut]:
    """List documents belonging to the authorized client workspace."""

    documents = db.scalars(
        select(Document)
        .where(
            Document.firm_id == client_ctx.membership.firm_id,
            Document.client_workspace_id == client_ctx.client.id,
        )
        .order_by(Document.created_at.desc())
    ).all()

    return [DocumentOut.model_validate(document) for document in documents]


@router.get(
    "/{client_id}/documents/{document_id}",
    response_model=DocumentDetailOut,
)
def get_document(
    document_id: uuid.UUID,
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
    db: Annotated[Session, Depends(get_db)],
) -> DocumentDetailOut:
    """Fetch a document and its extraction evidence."""

    document = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.firm_id == client_ctx.membership.firm_id,
            Document.client_workspace_id == client_ctx.client.id,
        )
    )

    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    return DocumentDetailOut.model_validate(document)


@router.get("/{client_id}/documents/{document_id}/file")
def get_document_file(
    document_id: uuid.UUID,
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
    db: Annotated[Session, Depends(get_db)],
):
    """Serve the original PDF to an authorized client user."""

    document = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.firm_id == client_ctx.membership.firm_id,
            Document.client_workspace_id == client_ctx.client.id,
        )
    )

    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    if document.content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="This document is not a PDF.",
        )

    settings = get_settings()
    storage_root = Path(settings.document_storage_dir).resolve()
    file_path = (storage_root / document.storage_key).resolve()

    if file_path.parent != storage_root or not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Original document file not found.",
        )

    return FileResponse(
        path=file_path,
        media_type="application/pdf",
        filename=document.original_filename,
        content_disposition_type="inline",
    )


@router.patch(
    "/{client_id}/documents/{document_id}/review",
    response_model=DocumentDetailOut,
)
def save_document_review(
    document_id: uuid.UUID,
    corrections: ReviewCorrections,
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
    db: Annotated[Session, Depends(get_db)],
) -> DocumentDetailOut:
    """Save accountant corrections while retaining original source evidence."""

    document = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.firm_id == client_ctx.membership.firm_id,
            Document.client_workspace_id == client_ctx.client.id,
        )
    )

    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    if document.status not in {
        DocumentStatus.READY.value,
        DocumentStatus.REVIEW_REQUIRED.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Document is not ready for review.",
        )

    extracted_data = dict(document.extracted_data or {})
    structured_data = dict(extracted_data.get("structured_data") or {})
    fields = dict(structured_data.get("fields") or {})

    if not fields:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No structured invoice fields are available for review.",
        )

    allowed_fields = set(fields.keys())
    unknown_fields = set(corrections.fields.keys()) - allowed_fields

    if unknown_fields:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported fields: {', '.join(sorted(unknown_fields))}",
        )

    if not corrections.fields:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide at least one field correction.",
        )

    for field_name, corrected_value in corrections.fields.items():
        value = corrected_value.strip()

        if not value:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"{field_name} cannot be empty.",
            )

        if len(value) > 1000:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"{field_name} exceeds the maximum length.",
            )

        existing_field = fields.get(field_name)

        if existing_field is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Field {field_name} has no extracted value to correct.",
            )

        updated_field = dict(existing_field)
        updated_field["value"] = value
        updated_field["review_required"] = False
        updated_field["corrected"] = True

        fields[field_name] = updated_field

    structured_data["fields"] = fields

    extracted_data["structured_data"] = structured_data
    extracted_data["review"] = {
        "reviewed_by": str(client_ctx.auth.user.id),
        "reviewed_at": datetime.now().astimezone().isoformat(),
        "corrected_fields": list(corrections.fields.keys()),
    }

    document.extracted_data = extracted_data

    record_audit_event(
        action="document.review",
        resource_type="document",
        resource_id=str(document.id),
        firm_id=client_ctx.membership.firm_id,
        actor_user_id=client_ctx.auth.user.id,
        client_workspace_id=client_ctx.client.id,
        metadata={
            "corrected_fields": list(corrections.fields.keys()),
        },
        db=db,
    )

    db.commit()
    db.refresh(document)

    return DocumentDetailOut.model_validate(document)
