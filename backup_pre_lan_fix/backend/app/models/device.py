"""Student and Device Model for Connected Examination Clients."""

from datetime import datetime, timezone
from pydantic import Field

from app.models.base import MongoBaseModel


class Device(MongoBaseModel):
    """Student examinee and connected device document model."""

    student_name: str
    student_identifier: str  # Roll number or registration ID
    device_name: str  # Hardware or client identifier (e.g., "Lab-PC-01")
    exam_id: str
    connection_status: str = "online"  # Options: "online", "offline"
    last_seen: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    registered_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
