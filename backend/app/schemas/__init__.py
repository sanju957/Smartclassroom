"""Pydantic Schemas Package."""

from app.schemas.teacher import (
    TeacherRegisterRequest,
    TeacherLoginRequest,
    TeacherResponse,
    TokenResponse,
)
from app.schemas.exam import (
    ExamCreateRequest,
    ExamStatusUpdateRequest,
    ExamResponse,
)
from app.schemas.device import (
    DeviceConnectRequest,
    DeviceStatusUpdateRequest,
    DeviceResponse,
    StudentRegisterRequest,
    StudentStatusResponse,
)
from app.schemas.event import (
    MonitoringEventCreate,
    MonitoringEventResponse,
    EventCreateRequest,
    EventResponse,
)
from app.schemas.alert import (
    AlertCreateRequest,
    AlertStatusUpdateRequest,
    AlertResponse,
    AlertCreate,
)

__all__ = [
    # Teacher
    "TeacherRegisterRequest",
    "TeacherLoginRequest",
    "TeacherResponse",
    "TokenResponse",
    # Exam
    "ExamCreateRequest",
    "ExamStatusUpdateRequest",
    "ExamResponse",
    # Device / Student
    "DeviceConnectRequest",
    "DeviceStatusUpdateRequest",
    "DeviceResponse",
    "StudentRegisterRequest",
    "StudentStatusResponse",
    # Event
    "MonitoringEventCreate",
    "MonitoringEventResponse",
    "EventCreateRequest",
    "EventResponse",
    # Alert
    "AlertCreateRequest",
    "AlertStatusUpdateRequest",
    "AlertResponse",
    "AlertCreate",
]
