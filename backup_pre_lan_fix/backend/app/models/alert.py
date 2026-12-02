"""Alert Model for Proctor Notifications and Security Infractions."""

from datetime import datetime, timezone
from pydantic import Field

from app.models.base import MongoBaseModel


class Alert(MongoBaseModel):
    """Proctor alert triggered by an anomaly or rule infraction."""

    student_id: str
    exam_id: str
    alert_type: str  # Options: "unauthorized_tab", "face_missing", "multiple_faces", "audio_noise"
    message: str
    severity: str = "medium"  # Options: "low", "medium", "high"
    status: str = "unresolved"  # Options: "unresolved", "acknowledged", "resolved"
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
