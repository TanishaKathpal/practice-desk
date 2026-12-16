from datetime import UTC, datetime

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import get_settings
from app.db.session import get_engine

router = APIRouter(tags=["system"])


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: str
    service: str
    environment: str
    version: str
    timestamp: str
    database: str


def _check_database() -> str:
    settings = get_settings()
    if not settings.database_url:
        return "unconfigured"
    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "connected"
    except SQLAlchemyError:
        return "unavailable"


@router.get("/api/health", response_model=HealthResponse)
@router.get("/health", response_model=HealthResponse, include_in_schema=False)
def health_check() -> HealthResponse:
    """Return service liveness and database connectivity status."""
    settings = get_settings()
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        environment=settings.app_env,
        version=settings.app_version,
        timestamp=datetime.now(UTC).isoformat(),
        database=_check_database(),
    )
