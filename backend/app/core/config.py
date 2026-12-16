from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "Practice Desk"
    app_env: str = "development"
    app_version: str = "0.1.0"
    cors_origins: str = "http://localhost:5173"

    # Database & RLS
    database_url: str = ""
    test_database_url: str = ""
    rls_app_role: str = "practice_desk_app"

    # Sessions & Security
    session_secret: str = ""
    session_ttl_hours: int = 168
    session_cookie_name: str = "pd_session"
    session_cookie_secure: bool = False

    model_config = SettingsConfigDict(
        env_file="../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
