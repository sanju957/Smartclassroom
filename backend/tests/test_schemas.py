"""Tests for Essential API Pydantic Schemas."""

import sys
from datetime import datetime, timezone
from pathlib import Path
import pytest
from pydantic import ValidationError

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.schemas import (
    AlertCreateRequest,
    AlertResponse,
    DeviceConnectRequest,
    DeviceResponse,
    ExamCreateRequest,
    ExamResponse,
    ExamStatusUpdateRequest,
    MonitoringEventCreate,
    MonitoringEventResponse,
    TeacherLoginRequest,
    TeacherRegisterRequest,
    TeacherResponse,
)


def test_teacher_schemas():
    """Verify teacher registration, login, and response schema validation."""
    # Valid register
    reg = TeacherRegisterRequest(
        name="Marie Curie",
        email="curie@science.edu",
        password="securePassword123",
    )
    assert reg.name == "Marie Curie"
    assert reg.role == "teacher"

    # Missing email raises error
    with pytest.raises(ValidationError):
        TeacherRegisterRequest(name="Marie Curie", password="password123")

    # Valid login
    login = TeacherLoginRequest(email="curie@science.edu", password="securePassword123")
    assert login.email == "curie@science.edu"

    # Valid response
    res = TeacherResponse(
        id="507f1f77bcf86cd799439011",
        name="Marie Curie",
        email="curie@science.edu",
        role="teacher",
    )
    assert res.id == "507f1f77bcf86cd799439011"


def test_exam_schemas():
    """Verify exam creation, status update, and response schema validation."""
    exam_req = ExamCreateRequest(
        title="Physics 101 Final Exam",
        duration=120,
        teacher_id="507f1f77bcf86cd799439011",
    )
    assert exam_req.duration == 120

    # Negative duration raises error
    with pytest.raises(ValidationError):
        ExamCreateRequest(title="Physics 101", duration=-10)

    # Status update
    update = ExamStatusUpdateRequest(status="active")
    assert update.status == "active"

    # Response
    res = ExamResponse(
        id="507f1f77bcf86cd799439012",
        title="Physics 101 Final Exam",
        duration=120,
        status="scheduled",
        teacher_id="507f1f77bcf86cd799439011",
    )
    assert res.status == "scheduled"


def test_device_student_schemas():
    """Verify student device registration and response schemas."""
    req = DeviceConnectRequest(
        student_name="Alice Smith",
        student_identifier="STUDENT-88",
        device_name="Desktop-Workstation-01",
        exam_id="507f1f77bcf86cd799439012",
    )
    assert req.student_name == "Alice Smith"

    res = DeviceResponse(
        id="507f1f77bcf86cd799439013",
        student_name="Alice Smith",
        student_identifier="STUDENT-88",
        device_name="Desktop-Workstation-01",
        exam_id="507f1f77bcf86cd799439012",
        connection_status="connected",
        last_seen=datetime.now(timezone.utc),
    )
    assert res.connection_status == "connected"


def test_event_schemas():
    """Verify monitoring telemetry event creation and response schemas."""
    req = MonitoringEventCreate(
        student_id="STUDENT-88",
        exam_id="507f1f77bcf86cd799439012",
        event_type="tab_switch",
        application_name="Browser",
        description="User focused external tab",
    )
    assert req.event_type == "tab_switch"

    res = MonitoringEventResponse(
        id="507f1f77bcf86cd799439014",
        student_id="STUDENT-88",
        exam_id="507f1f77bcf86cd799439012",
        event_type="tab_switch",
        description="User focused external tab",
        timestamp=datetime.now(timezone.utc),
    )
    assert res.id == "507f1f77bcf86cd799439014"


def test_alert_schemas():
    """Verify alert creation and response schemas."""
    req = AlertCreateRequest(
        student_id="STUDENT-88",
        exam_id="507f1f77bcf86cd799439012",
        alert_type="multiple_tabs",
        message="Student opened multiple disallowed browser tabs.",
        severity="high",
    )
    assert req.severity == "high"

    res = AlertResponse(
        id="507f1f77bcf86cd799439015",
        student_id="STUDENT-88",
        exam_id="507f1f77bcf86cd799439012",
        alert_type="multiple_tabs",
        message="Student opened multiple disallowed browser tabs.",
        severity="high",
        status="unresolved",
        timestamp=datetime.now(timezone.utc),
    )
    assert res.status == "unresolved"

