import hashlib
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO

from fastapi import HTTPException

ALLOWED_TYPES = {
    "application/pdf": (".pdf", b"%PDF-"),
    "image/jpeg": (".jpg", b"\xff\xd8\xff"),
    "image/png": (".png", b"\x89PNG\r\n\x1a\n"),
}

CHUNK_SIZE = 1024 * 1024


@dataclass(frozen=True)
class StoredDocument:
    storage_key: str
    sha256: str
    file_size: int


def save_document(
    file: BinaryIO,
    *,
    content_type: str,
    storage_dir: str,
    max_size_bytes: int,
) -> StoredDocument:
    """Validate and store a document under a generated private storage key."""

    file_type = ALLOWED_TYPES.get(content_type)
    if file_type is None:
        raise HTTPException(
            status_code=415,
            detail="Only PDF, JPEG and PNG files are supported.",
        )

    extension, expected_signature = file_type
    file.seek(0)

    first_chunk = file.read(CHUNK_SIZE)
    if not first_chunk.startswith(expected_signature):
        raise HTTPException(
            status_code=415,
            detail="The file content does not match its declared file type.",
        )

    document_id = uuid.uuid4().hex
    storage_key = f"{document_id}{extension}"

    root = Path(storage_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    destination = root / storage_key

    digest = hashlib.sha256()
    total_size = 0

    try:
        with destination.open("xb") as output:
            chunk = first_chunk

            while chunk:
                total_size += len(chunk)

                if total_size > max_size_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail="File exceeds the maximum upload size.",
                    )

                digest.update(chunk)
                output.write(chunk)
                chunk = file.read(CHUNK_SIZE)

    except Exception:
        destination.unlink(missing_ok=True)
        raise

    return StoredDocument(
        storage_key=storage_key,
        sha256=digest.hexdigest(),
        file_size=total_size,
    )
