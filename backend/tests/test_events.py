"""Tests for Monitoring Event Management APIs."""

import sys
import uuid
from pathlib import Path
from bson import ObjectId
import pytest
from fastapi.testclient import TestClient

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app


def get_authenticated_teacher_client(client: TestClient, teacher_name: str = "Prof. EventTester"):
    """Helper to create and authenticate a test teacher."""
    unique = uuid.uuid4().hex[:8]
    email = f"teacher_event_{unique}@university.edu"
    password = "SecurePassword123!"

    reg_res = client.post(
        "/auth/register",
        json={"name": teacher_name, "email": email, "password": password, "role": "teacher"},
    )
    assert reg_res.status_code == 201
    teacher_id = reg_res.json()["id"]

    login_res = client.post("/auth/login", json={"email": email, "password": password})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}, teacher_id


def setup_exam_and_student(client: TestClient, teacher_name: str = "Prof. Supervisor"):
    """Helper to create an authenticated teacher, an exam, and register a student device."""
    headers, teacher_id = get_authenticated_teacher_client(client, teacher_name)

    # 1. Create Exam
    exam_res = client.post(
        "/exams",
        json={"title": "Software Engineering Final", "duration": 180},
        headers=headers,
    )
    assert exam_res.status_code == 201
    exam_id = exam_res.json()["id"]

    # 2. Register Student Device
    student_id = f"STU-{uuid.uuid4().hex[:6]}"
    dev_res = client.post(
        "/devices/register",
        json={
            "student_name": "Margaret Hamilton",
            "student_identifier": student_id,
            "device_name": "Apollo-Guidance-Station",
            "exam_id": exam_id,
        },
    )
    assert dev_res.status_code == 201

    return headers, teacher_id, exam_id, student_id


def test_create_monitoring_event_success():
    """Verify student telemetry event can be recorded and normalized to canonical device ID."""
    with TestClient(app) as client:
        headers, _, exam_id, student_id = setup_exam_and_student(client, "Prof. Hamilton")

        students_res = client.get(f"/exams/{exam_id}/students", headers=headers)
        assert students_res.status_code == 200
        device_id = students_res.json()[0]["id"]

        payload = {
            "student_id": student_id,
            "exam_id": exam_id,
            "event_type": "tab_switch",
            "application_name": "Google Chrome",
            "description": "Student navigated away from the exam tab",
        }
        response = client.post("/events", json=payload)
        assert response.status_code == 201, response.text
        data = response.json()
        assert data["student_id"] == device_id
        assert data["exam_id"] == exam_id
        assert data["event_type"] == "tab_switch"
        assert data["application_name"] == "Google Chrome"
        assert "Student navigated away" in data["description"]
        assert "timestamp" in data
        assert "id" in data


def test_tab_switch_creates_automatic_medium_alert():
    """Verify POST /events with event_type='tab_switch' creates both a MonitoringEvent and medium Alert."""
    with TestClient(app) as client:
        headers, _, exam_id, student_id = setup_exam_and_student(client, "Prof. AutoAlert")

        students_res = client.get(f"/exams/{exam_id}/students", headers=headers)
        assert students_res.status_code == 200
        device_id = students_res.json()[0]["id"]

        # 1. Policy violation: tab_switch -> automatic medium alert
        event_res = client.post(
            "/events",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "event_type": "tab_switch",
                "application_name": "Web Browser",
                "description": "Browser tab lost visibility / switched tab",
            },
        )
        assert event_res.status_code == 201, event_res.text
        event_data = event_res.json()
        assert event_data["student_id"] == device_id
        assert event_data["event_type"] == "tab_switch"

        alerts_res = client.get(f"/exams/{exam_id}/alerts", headers=headers)
        assert alerts_res.status_code == 200
        alerts = alerts_res.json()
        matching = [a for a in alerts if a["student_id"] == device_id and a["alert_type"] == "tab_switch"]
        assert len(matching) == 1
        assert matching[0]["severity"] == "medium"
        assert matching[0]["status"] == "unresolved"

        # 2. Non-violation: heartbeat -> must NOT create a new alert
        hb_res = client.post(
            "/events",
            json={
                "student_id": device_id,
                "exam_id": exam_id,
                "event_type": "heartbeat",
                "description": "Periodic device keepalive",
            },
        )
        assert hb_res.status_code == 201
        alerts_after_hb = client.get(f"/exams/{exam_id}/alerts", headers=headers).json()
        assert len(alerts_after_hb) == 1


def test_create_event_missing_required_fields():
    """Verify validation error when required fields are missing."""
    with TestClient(app) as client:
        # Missing event_type and description
        res = client.post(
            "/events",
            json={"student_id": "STUDENT-01", "exam_id": str(ObjectId())},
        )
        assert res.status_code == 422


def test_create_event_invalid_event_type():
    """Verify rejection of unauthorized/invalid event types."""
    with TestClient(app) as client:
        _, _, exam_id, student_id = setup_exam_and_student(client)

        payload = {
            "student_id": student_id,
            "exam_id": exam_id,
            "event_type": "unauthorized_malicious_type",
            "description": "Invalid event testing",
        }
        res = client.post("/events", json=payload)
        assert res.status_code == 400
        assert "authorized types" in res.json()["detail"].lower()


def test_create_event_invalid_exam_id():
    """Verify handling of malformed and non-existent exam IDs."""
    with TestClient(app) as client:
        # Malformed ID
        res_bad = client.post(
            "/events",
            json={
                "student_id": "STU-1",
                "exam_id": "malformed-hex-id",
                "event_type": "heartbeat",
                "description": "Heartbeat",
            },
        )
        assert res_bad.status_code == 400

        # Non-existent valid ObjectId
        fake_exam = str(ObjectId())
        res_not_found = client.post(
            "/events",
            json={
                "student_id": "STU-1",
                "exam_id": fake_exam,
                "event_type": "heartbeat",
                "description": "Heartbeat",
            },
        )
        assert res_not_found.status_code == 404
        assert "exam not found" in res_not_found.json()["detail"].lower()


def test_create_event_unregistered_student():
    """Verify rejection when student is not registered for the exam."""
    with TestClient(app) as client:
        headers, _, exam_id, _ = setup_exam_and_student(client)

        res = client.post(
            "/events",
            json={
                "student_id": "UNREGISTERED-STUDENT-99",
                "exam_id": exam_id,
                "event_type": "window_blur",
                "description": "Window lost focus",
            },
        )
        assert res.status_code == 404
        assert "not registered" in res.json()["detail"].lower()


def test_retrieve_events_for_exam():
    """Verify owner teacher can query events via both /exams/{id}/events and /events?exam_id=..."""
    with TestClient(app) as client:
        headers, _, exam_id, student_id = setup_exam_and_student(client, "Prof. Metrics")

        # Record two events
        client.post(
            "/events",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "event_type": "window_blur",
                "description": "Examinee window lost focus",
            },
        )
        client.post(
            "/events",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "event_type": "window_focus",
                "description": "Examinee window regained focus",
            },
        )

        # 1. Query via /exams/{exam_id}/events
        res_route = client.get(f"/exams/{exam_id}/events", headers=headers)
        assert res_route.status_code == 200
        events_route = res_route.json()
        assert len(events_route) >= 2
        types = [e["event_type"] for e in events_route]
        assert "window_blur" in types
        assert "window_focus" in types

        # 2. Query via /events?exam_id=...
        res_query = client.get(f"/events?exam_id={exam_id}", headers=headers)
        assert res_query.status_code == 200
        events_query = res_query.json()
        assert len(events_query) >= 2


def test_retrieve_events_cross_teacher_unauthorized():
    """Verify another teacher cannot access events from an exam they do not own."""
    with TestClient(app) as client:
        headers_owner, _, exam_id, student_id = setup_exam_and_student(client, "Prof. OwnerTeacher")
        headers_other, _ = get_authenticated_teacher_client(client, "Prof. SnoopingTeacher")

        # Record an event
        client.post(
            "/events",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "event_type": "heartbeat",
                "description": "Periodic keepalive ping",
            },
        )

        # Cross-teacher request -> 403 Forbidden
        res_forbidden_path = client.get(f"/exams/{exam_id}/events", headers=headers_other)
        assert res_forbidden_path.status_code == 403

        res_forbidden_query = client.get(f"/events?exam_id={exam_id}", headers=headers_other)
        assert res_forbidden_query.status_code == 403

        # Unauthenticated request -> 401 Unauthorized
        res_unauth = client.get(f"/exams/{exam_id}/events")
        assert res_unauth.status_code == 401

