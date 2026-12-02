"""Pydantic Schemas for Security Infraction Alerts."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class AlertCreateRequest(BaseModel):
    """Payload for generating a proctor alert notification."""

    student_id: str = Field(..., min_length=1)
    exam_id: str = Field(..., min_length=1)
    alert_type: str = Field(..., min_length=1, description="e.g. unauthorized_tab, face_missing")
    message: str = Field(..., min_length=1)
    severity: str = Field(default="medium", description="Severity: low, medium, high, critical")


class AlertStatusUpdateRequest(BaseModel):
    """Payload for updating alert resolution status."""

    status: str = Field(..., description="Alert status: unresolved, acknowledged, resolved")


class AlertResponse(BaseModel):
    """Response model for alert notifications."""

    id: str
    student_id: str
    exam_id: str
    alert_type: str
    message: str
    severity: str
    status: str
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# Friendly alias
AlertCreate = AlertCreateRequest
