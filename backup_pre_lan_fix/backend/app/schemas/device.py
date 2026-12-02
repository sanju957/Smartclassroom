"""Pydantic Schemas for Student Examination Devices."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


class DeviceConnectRequest(BaseModel):
    """Payload when a student client registers or joins an examination."""

    student_name: str = Field(..., min_length=2, max_length=100)
    student_identifier: str = Field(..., min_length=1, max_length=100, description="Roll number or registration ID")
    device_name: str = Field(..., min_length=1, max_length=100, description="Machine/terminal name")
    exam_id: str = Field(..., min_length=1, description="Target exam ID")


class DeviceStatusUpdateRequest(BaseModel):
    """Payload for updating device connection status."""

    status: Optional[str] = Field(None, description="Connection status: online, offline")
    connection_status: Optional[str] = Field(None, description="Connection status: online, offline")

    @model_validator(mode="after")
    def validate_status(self):
        val = self.status or self.connection_status
        if not val:
            raise ValueError("Either 'status' or 'connection_status' must be provided")
        val = val.strip().lower()
        if val not in {"online", "offline"}:
            raise ValueError("Status must be either 'online' or 'offline'")
        self.status = val
        self.connection_status = val
        return self


class DeviceResponse(BaseModel):
    """Response model for student device status and telemetry."""

    id: str
    student_name: str
    student_identifier: str
    device_name: str
    exam_id: str
    connection_status: str
    last_seen: datetime
    registered_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# Friendly aliases matching prompt terminology
StudentStatusResponse = DeviceResponse
StudentRegisterRequest = DeviceConnectRequest
