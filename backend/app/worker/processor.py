import logging
import socket
import time
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import text

from app.core.config import get_settings
from app.db.session import get_session_factory, set_transaction_tenant_context
from app.models.document import Document
from app.models.job import Job
from app.services.extraction import extract_document

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)

logger = logging.getLogger("practice_desk.worker")

WORKER_NAME = f"{socket.gethostname()}-{uuid.uuid4().hex[:8]}"
POLL_INTERVAL = 3
RECOVERY_INTERVAL = 60


def claim_job():
    db = get_session_factory()()

    try:
        result = (
            db.execute(
                text("SELECT * FROM claim_next_document_job(:worker_name)"),
                {"worker_name": WORKER_NAME},
            )
            .mappings()
            .first()
        )

        db.commit()
        return dict(result) if result else None

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def recover_stale_jobs():
    db = get_session_factory()()

    try:
        count = db.execute(text("SELECT public.recover_stale_document_jobs()")).scalar_one()

        db.commit()

        if count:
            logger.warning("Recovered %s stale jobs", count)

    except Exception:
        db.rollback()
        logger.exception("Stale job recovery failed")

    finally:
        db.close()


def process_job(job_data: dict):
    db = get_session_factory()()

    firm_id = job_data["firm_id"]
    client_id = job_data["client_workspace_id"]
    user_id = job_data["created_by"]

    try:
        set_transaction_tenant_context(
            db,
            firm_id=firm_id,
            user_id=user_id,
            client_id=client_id,
        )

        job = db.get(Job, job_data["job_id"])
        document = db.get(Document, job_data["document_id"])

        if not job or not document:
            raise RuntimeError("Job or document not found")

        file_path = Path(get_settings().document_storage_dir) / document.storage_key

        if not file_path.is_file():
            raise FileNotFoundError(f"Stored document not found: {document.storage_key}")

        extracted = extract_document(
            file_path,
            document.content_type,
        )

        document.page_count = extracted["page_count"]
        document.extracted_data = extracted
        document.processed_at = datetime.now(UTC)
        document.error_message = None

        if extracted["text"].strip():
            document.status = "ready"
        else:
            document.status = "review_required"
            document.error_message = "No readable text detected. Manual review required."

        job.status = "completed"
        job.last_error = None
        job.completed_at = datetime.now(UTC)
        job.locked_at = None
        job.locked_by = None

        db.commit()

        logger.info(
            "Processed document %s using %s",
            document.id,
            extracted["extraction_method"],
        )

    except Exception as exc:
        db.rollback()
        logger.exception("Processing failed: %s", job_data["job_id"])

        try:
            set_transaction_tenant_context(
                db,
                firm_id=firm_id,
                user_id=user_id,
                client_id=client_id,
            )

            job = db.get(Job, job_data["job_id"])
            document = db.get(Document, job_data["document_id"])

            if job:
                message = str(exc)[:4000]
                job.last_error = message

                if job.attempts >= job.max_attempts:
                    job.status = "failed"
                    job.completed_at = datetime.now(UTC)

                    if document:
                        document.status = "failed"
                        document.error_message = message
                else:
                    job.status = "queued"
                    job.available_at = datetime.now(UTC) + timedelta(seconds=10 * job.attempts)
                    job.locked_at = None
                    job.locked_by = None

                    if document:
                        document.status = "queued"
                        document.error_message = message

            db.commit()

        except Exception:
            db.rollback()
            logger.exception("Could not save failure state")

    finally:
        db.close()


def run_worker():
    logger.info("Worker started: %s", WORKER_NAME)
    last_recovery = 0.0

    while True:
        try:
            now = time.monotonic()

            if now - last_recovery >= RECOVERY_INTERVAL:
                recover_stale_jobs()
                last_recovery = now

            job = claim_job()

            if job:
                logger.info("Claimed job %s", job["job_id"])
                process_job(job)
            else:
                time.sleep(POLL_INTERVAL)

        except Exception:
            logger.exception("Worker loop error")
            time.sleep(5)


if __name__ == "__main__":
    run_worker()
