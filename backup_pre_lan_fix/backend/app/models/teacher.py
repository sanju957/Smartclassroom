"""Teacher Model for Proctor and Invigilator Accounts."""

from datetime import datetime, timezone
from pydantic import Field

from app.models.base import MongoBaseModel


class Teacher(MongoBaseModel):
    """Teacher / Proctor account document model."""

    name: str
    email: str
    password_hash: str
    role: str = "teacher"  # Options: "teacher", "invigilator", "admin"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
