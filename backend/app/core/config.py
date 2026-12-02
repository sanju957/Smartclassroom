"""Application Configuration Settings."""

import json
from pathlib import Path
from typing import Any, List, Optional

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Locate backend root directory where .env resides
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
ENV_PATH = BACKEND_DIR / ".env"


def _parse_origins(value: Any) -> List[str]:
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return []
        if stripped.startswith("[") and stripped.endswith("]"):
            try:
                parsed = json.loads(stripped)
                if isinstance(parsed, list):
                    return [str(o).strip() for o in parsed if str(o).strip()]
            except Exception:
                pass
        return [origin.strip() for origin in stripped.split(",") if origin.strip()]
    if isinstance(value, list):
        return [str(o).strip() for o in value if str(o).strip()]
    return []


class Settings(BaseSettings):
    """Application settings loaded from environment and .env file."""

    # Server Configuration
    PROJECT_NAME: str = "Examination Monitoring System"
    ENVIRONMENT: str = "development"
    PORT: int = 8000
    HOST: str = "0.0.0.0"

    # Security & Authentication (supports both SECRET_KEY/ALGORITHM and JWT_SECRET/JWT_ALGORITHM)
    SECRET_KEY: str = "replace_with_a_secure_random_secret_key"
    ALGORITHM: str = "HS256"
    JWT_SECRET: Optional[str] = None
    JWT_ALGORITHM: Optional[str] = None
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Database Configuration
    MONGODB_URL: str = "mongodb://localhost:27017"
    DATABASE_NAME: str = "exam_monitoring_db"

    # CORS Configuration (supports comma-separated CORS_ORIGINS and ALLOWED_ORIGINS)
    ALLOWED_ORIGINS: List[str] = [
        "https://localhost:5173",
        "http://localhost:5173",
        "http://localhost:3000",
    ]
    CORS_ORIGINS: Optional[str] = None

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Any) -> List[str]:
        parsed = _parse_origins(v)
        return parsed if parsed else [
            "https://localhost:5173",
            "http://localhost:5173",
            "http://localhost:3000",
        ]

    @model_validator(mode="after")
    def apply_cloud_env_aliases(self) -> "Settings":
        if self.JWT_SECRET and self.JWT_SECRET.strip():
            self.SECRET_KEY = self.JWT_SECRET.strip()
        if self.JWT_ALGORITHM and self.JWT_ALGORITHM.strip():
            self.ALGORITHM = self.JWT_ALGORITHM.strip()
        if self.CORS_ORIGINS and self.CORS_ORIGINS.strip():
            cors_list = _parse_origins(self.CORS_ORIGINS)
            if cors_list:
                self.ALLOWED_ORIGINS = cors_list
        return self

    model_config = SettingsConfigDict(
        env_file=str(ENV_PATH) if ENV_PATH.exists() else ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
