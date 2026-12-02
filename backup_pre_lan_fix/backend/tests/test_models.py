"""Tests for Essential MongoDB Database Models."""

import sys
from pathlib import Path
from bson import ObjectId

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.models import Alert, Device, Exam, MonitoringEvent, Teacher


def test_teacher_model():
    """Verify Teacher model creation, defaults, and MongoDB conversion."""
    teacher = Teacher(
        name="Prof. Alan Turing",
        email="alan@university.edu",
        password_hash="hashed_secret_123",
    )
    assert teacher.name == "Prof. Alan Turing"
    assert teacher.role == "teacher"
    assert teacher.id is None
    assert teacher.created_at is not None

    # Simulate MongoDB document with ObjectId
    oid = ObjectId()
    doc = {
        "_id": oid,
        "name": "Prof. Ada Lovelace",
        "email": "ada@university.edu",
        "password_hash": "hashed_secret_456",
        "role": "invigilator",
    }
    t_from_db = Teacher.from_mongo(doc)
    assert t_from_db.id == str(oid)
    assert t_from_db.role == "invigilator"

    # Test to_mongo() serialization
    mongo_dict = t_from_db.to_mongo()
    assert isinstance(mongo_dict["_id"], ObjectId)
    assert mongo_dict["_id"] == oid


def test_exam_model():
    """Verify Exam model creation, duration, and status defaults."""
    exam = Exam(
        title="Computer Networks Midterm",
        duration=90,
        teacher_id=str(ObjectId()),
    )
    assert exam.title == "Computer Networks Midterm"
    assert exam.duration == 90
    assert exam.status == "scheduled"
    assert exam.teacher_id is not None

    mongo_data = exam.to_mongo()
    assert mongo_data["title"] == "Computer Networks Midterm"
    assert mongo_data["status"] == "scheduled"


def test_device_model():
    """Verify Student and Device model attributes and connection status."""
    device = Device(
        student_name="John Doe",
        student_identifier="CS-2026-0042",
        device_name="Lab-Terminal-12",
        exam_id=str(ObjectId()),
    )
    assert device.student_name == "John Doe"
    assert device.student_identifier == "CS-2026-0042"
    assert device.connection_status == "online"
    assert device.last_seen is not None


def test_monitoring_event_model():
    """Verify Monitoring Event model records telemetry events."""
    event = MonitoringEvent(
        student_id="CS-2026-0042",
        exam_id=str(ObjectId()),
        event_type="tab_switch",
        application_name="Google Chrome",
        description="User switched away from exam tab to browser search",
    )
    assert event.event_type == "tab_switch"
    assert event.application_name == "Google Chrome"
    assert event.timestamp is not None


def test_alert_model():
    """Verify Alert model creation and severity defaults."""
    alert = Alert(
        student_id="CS-2026-0042",
        exam_id=str(ObjectId()),
        alert_type="unauthorized_tab",
        message="Student opened an unauthorized browser window during the exam.",
        severity="high",
    )
    assert alert.alert_type == "unauthorized_tab"
    assert alert.severity == "high"
    assert alert.status == "unresolved"
    assert alert.timestamp is not None

