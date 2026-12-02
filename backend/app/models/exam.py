"""Exam Model for Examination Sessions."""

from datetime import datetime, timezone
from typing import Optional
from pydantic import Field

from app.models.base import MongoBaseModel


class Exam(MongoBaseModel):
    """Examination session document model."""

    title: str
    duration: int  # Duration in minutes
    status: str = "scheduled"  # Options: "scheduled", "active", "completed", "cancelled"
    teacher_id: str
    exam_code: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
