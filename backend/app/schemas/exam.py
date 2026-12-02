"""Pydantic Schemas for Examination Management."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class ExamCreateRequest(BaseModel):
    """Payload for scheduling a new examination."""

    title: str = Field(..., min_length=2, max_length=200)
    duration: int = Field(..., gt=0, description="Duration in minutes")
    teacher_id: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None


class ExamStatusUpdateRequest(BaseModel):
    """Payload for transitioning examination state."""

    status: str = Field(..., description="New exam status (e.g., scheduled, active, completed, cancelled)")


class ExamResponse(BaseModel):
    """Response model for examination details."""

    id: str
    title: str
    duration: int
    status: str
    teacher_id: str
    exam_code: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
