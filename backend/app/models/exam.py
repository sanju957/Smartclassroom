"""Exam Model for Examination Sessions."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import Field

from app.models.base import MongoBaseModel


class Exam(MongoBaseModel):
    """Examination session document model."""

    title: str
    duration: int  # Duration in minutes
    status: str = "scheduled"  # Options: "scheduled", "active", "completed", "cancelled"
    teacher_id: str
    exam_code: Optional[str] = None
    subject: Optional[str] = "General Computer Science"
    topic: Optional[str] = None
    num_questions: int = 10
    difficulty_level: str = "semester"
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    scheduled_start: Optional[datetime] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
