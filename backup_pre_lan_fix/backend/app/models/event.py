"""Monitoring Event Model for Telemetry Audit Records."""

from datetime import datetime, timezone
from typing import Optional
from pydantic import Field

from app.models.base import MongoBaseModel


class MonitoringEvent(MongoBaseModel):
    """Telemetry and activity event logged during an examination."""

    student_id: str
    exam_id: str
    event_type: str  # Options: "tab_switch", "window_blur", "app_launched", "heartbeat", etc.
    application_name: Optional[str] = None
    description: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
