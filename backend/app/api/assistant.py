import hashlib
import json
import re
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.api.deps import ClientContext, require_client_access
from app.db.session import get_db
from app.models.document import Document
from app.services.assistant import answer_from_sources, retrieve_pages

router = APIRouter(
    prefix="/api/clients/{client_id}/assistant",
    tags=["AI Assistant"],
)


class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=2000)


class Citation(BaseModel):
    source: str
    document_id: uuid.UUID
    document_name: str
    page: int
    excerpt: str


class AskResponse(BaseModel):
    answer: str
    citations: list[Citation]
    model: str
    cache_hit: bool = False


def make_hash(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def make_document_fingerprint(documents: list[Document]) -> str:
    document_state = []

    for document in sorted(documents, key=lambda item: str(item.id)):
        document_state.append(
            {
                "id": str(document.id),
                "updated_at": (document.updated_at.isoformat() if document.updated_at else None),
                "status": str(document.status),
                "extracted_data": document.extracted_data or {},
            }
        )

    serialized = json.dumps(
        document_state,
        sort_keys=True,
        default=str,
        ensure_ascii=False,
    )

    return make_hash(serialized)


def load_cached_answer(
    db: Session,
    firm_id: uuid.UUID,
    client_id: uuid.UUID,
    question_hash: str,
    document_fingerprint: str,
) -> AskResponse | None:
    result = (
        db.execute(
            text(
                """
            SELECT answer, citations, model
            FROM assistant_query_cache
            WHERE firm_id = :firm_id
              AND client_workspace_id = :client_id
              AND question_hash = :question_hash
              AND document_fingerprint = :fingerprint
            LIMIT 1
            """
            ),
            {
                "firm_id": firm_id,
                "client_id": client_id,
                "question_hash": question_hash,
                "fingerprint": document_fingerprint,
            },
        )
        .mappings()
        .first()
    )

    if not result:
        return None

    stored_citations = result["citations"] or []

    return AskResponse(
        answer=result["answer"],
        citations=[Citation.model_validate(item) for item in stored_citations],
        model=result["model"],
        cache_hit=True,
    )


def save_cached_answer(
    db: Session,
    firm_id: uuid.UUID,
    client_id: uuid.UUID,
    question_hash: str,
    document_fingerprint: str,
    response: AskResponse,
) -> None:
    citations_json = json.dumps(
        [citation.model_dump(mode="json") for citation in response.citations]
    )

    db.execute(
        text(
            """
            INSERT INTO assistant_query_cache (
                id,
                firm_id,
                client_workspace_id,
                question_hash,
                document_fingerprint,
                answer,
                citations,
                model
            )
            VALUES (
                gen_random_uuid(),
                :firm_id,
                :client_id,
                :question_hash,
                :fingerprint,
                :answer,
                CAST(:citations AS jsonb),
                :model
            )
            ON CONFLICT (
                firm_id,
                client_workspace_id,
                question_hash,
                document_fingerprint
            )
            DO UPDATE SET
                answer = EXCLUDED.answer,
                citations = EXCLUDED.citations,
                model = EXCLUDED.model
            """
        ),
        {
            "firm_id": firm_id,
            "client_id": client_id,
            "question_hash": question_hash,
            "fingerprint": document_fingerprint,
            "answer": response.answer,
            "citations": citations_json,
            "model": response.model,
        },
    )

    db.commit()


@router.post("/ask", response_model=AskResponse)
def ask_question(
    payload: AskRequest,
    client_ctx: Annotated[ClientContext, Depends(require_client_access)],
    db: Annotated[Session, Depends(get_db)],
) -> AskResponse:
    """Answer a question using only the selected client's documents."""

    firm_id = client_ctx.membership.firm_id
    client_id = client_ctx.client.id

    documents = db.scalars(
        select(Document).where(
            Document.firm_id == firm_id,
            Document.client_workspace_id == client_id,
            Document.status.in_(["ready", "review_required"]),
        )
    ).all()

    question_hash = make_hash(" ".join(payload.question.lower().split()))

    document_fingerprint = make_document_fingerprint(list(documents))

    cached_response = load_cached_answer(
        db,
        firm_id,
        client_id,
        question_hash,
        document_fingerprint,
    )

    if cached_response:
        return cached_response

    sources = retrieve_pages(list(documents), payload.question)

    if not sources:
        return AskResponse(
            answer=(
                "I couldn't find relevant information in the processed "
                "documents for this client. Try asking about a specific "
                "invoice, vendor, amount, or date."
            ),
            citations=[],
            model="retrieval-only",
            cache_hit=False,
        )

    try:
        answer = answer_from_sources(payload.question, sources)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="The AI service could not generate an answer. Please try again.",
        ) from exc

    cited_indexes = {int(match) for match in re.findall(r"\[?S(\d+)\]?", answer)}

    citations = [
        Citation(
            source=f"S{index}",
            document_id=source["document_id"],
            document_name=source["document_name"],
            page=source["page"],
            excerpt=source["text"][:500],
        )
        for index, source in enumerate(sources, start=1)
        if index in cited_indexes
    ]

    response = AskResponse(
        answer=answer,
        citations=citations,
        model="groq",
        cache_hit=False,
    )

    save_cached_answer(
        db,
        firm_id,
        client_id,
        question_hash,
        document_fingerprint,
        response,
    )

    return response
