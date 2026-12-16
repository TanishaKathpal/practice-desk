import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import Response

from app.core.config import get_settings

_password_hasher = PasswordHasher(
    time_cost=2,
    memory_cost=65536,
    parallelism=2,
    hash_len=32,
    salt_len=16,
)


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    if not password:
        raise ValueError("Password must not be empty.")
    return _password_hasher.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    if not plain_password or not password_hash:
        return False
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def password_needs_rehash(password_hash: str) -> bool:
    """Return True if the stored Argon2id hash parameters should be upgraded."""
    return _password_hasher.check_needs_rehash(password_hash)


def generate_session_token() -> str:
    """Generate a cryptographically secure opaque session token."""
    return secrets.token_urlsafe(32)


def hash_session_token(token: str) -> str:
    """Return the SHA-256 hex digest of a session token for database storage."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def compute_session_expiry(now: datetime | None = None) -> datetime:
    """Compute session expiration timestamp from configured TTL hours."""
    settings = get_settings()
    base = now or datetime.now(UTC)
    return base + timedelta(hours=settings.session_ttl_hours)


def set_session_cookie(response: Response, raw_token: str) -> None:
    """Set the HttpOnly, SameSite session cookie on the HTTP response."""
    settings = get_settings()
    is_secure = settings.session_cookie_secure or settings.app_env.lower() == "production"
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        max_age=settings.session_ttl_hours * 3600,
        httponly=True,
        secure=is_secure,
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    """Clear the session cookie on logout."""
    settings = get_settings()
    is_secure = settings.session_cookie_secure or settings.app_env.lower() == "production"
    response.delete_cookie(
        key=settings.session_cookie_name,
        httponly=True,
        secure=is_secure,
        samesite="lax",
        path="/",
    )
