"""Application Configuration using Pydantic Settings."""

from typing import List, Union
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DEV_SECRET_KEY = "dev-insecure-secret-key-change-in-production-1234567890abcdef"
PLACEHOLDER_SECRET_KEYS = {
    DEFAULT_DEV_SECRET_KEY,
    "replace-with-a-cryptographically-secure-random-secret-key-min-32-chars",
}


class Settings(BaseSettings):
    PROJECT_NAME: str = "AI-Powered Food Waste Management Platform"
    API_V1_STR: str = "/api/v1"

    # Security
    SECRET_KEY: str = DEFAULT_DEV_SECRET_KEY
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database
    DATABASE_URL: str = "sqlite:///./waste_management.db"

    # Environment
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: str) -> str:
        """Convert legacy postgres:// or postgresql:// URLs to postgresql+psycopg:// for psycopg v3."""
        if isinstance(v, str):
            trimmed = v.strip()
            if trimmed.startswith("postgres://"):
                return "postgresql+psycopg://" + trimmed[len("postgres://"):]
            if trimmed.startswith("postgresql://"):
                return "postgresql+psycopg://" + trimmed[len("postgresql://"):]
            return trimmed
        return v

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.strip().startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        return v

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """Refuse to start in production if SECRET_KEY is missing or still a default placeholder."""
        if self.ENVIRONMENT.strip().lower() == "production":
            if not self.SECRET_KEY or not self.SECRET_KEY.strip() or self.SECRET_KEY.strip() in PLACEHOLDER_SECRET_KEYS:
                raise ValueError(
                    "Refusing to start in production with the default SECRET_KEY. "
                    "Set a strong SECRET_KEY environment variable."
                )
        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
