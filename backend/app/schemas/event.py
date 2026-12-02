"""Pydantic Schemas for Monitoring Telemetry Events."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class MonitoringEventCreate(BaseModel):
    """Payload for logging a student examination monitoring event."""

    student_id: str = Field(..., min_length=1)
    exam_id: str = Field(..., min_length=1)
    event_type: str = Field(..., min_length=1, description="e.g. tab_switch, window_blur, heartbeat")
    application_name: Optional[str] = None
    description: str = Field(..., min_length=1)
    timestamp: Optional[datetime] = None


class MonitoringEventResponse(BaseModel):
    """Response model for recorded telemetry audit event."""

    id: str
    student_id: str
    exam_id: str
    event_type: str
    application_name: Optional[str] = None
    description: str
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# Friendly alias
EventCreateRequest = MonitoringEventCreate
EventResponse = MonitoringEventResponse
