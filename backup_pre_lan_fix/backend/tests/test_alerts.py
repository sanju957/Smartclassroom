"""Tests for Alert Management APIs."""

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


def get_authenticated_teacher_client(client: TestClient, teacher_name: str = "Prof. AlertTester"):
    """Helper to register and login a test teacher."""
    unique = uuid.uuid4().hex[:8]
    email = f"teacher_alert_{unique}@university.edu"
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


def setup_exam_and_student(client: TestClient, teacher_name: str = "Prof. Proctor"):
    """Helper to create an authenticated teacher, an exam, and register a student."""
    headers, teacher_id = get_authenticated_teacher_client(client, teacher_name)

    # 1. Create Exam
    exam_res = client.post(
        "/exams",
        json={"title": "Data Security 401", "duration": 120},
        headers=headers,
    )
    assert exam_res.status_code == 201
    exam_id = exam_res.json()["id"]

    # 2. Register Student Device
    student_id = f"STU-ALERT-{uuid.uuid4().hex[:6]}"
    dev_res = client.post(
        "/devices/register",
        json={
            "student_name": "Katherine Johnson",
            "student_identifier": student_id,
            "device_name": "Trajectory-Station-01",
            "exam_id": exam_id,
        },
    )
    assert dev_res.status_code == 201

    return headers, teacher_id, exam_id, student_id


def test_create_alert_success():
    """Verify alert creation with status 'unresolved' and assigned metadata."""
    with TestClient(app) as client:
        _, _, exam_id, student_id = setup_exam_and_student(client, "Prof. Security")

        payload = {
            "student_id": student_id,
            "exam_id": exam_id,
            "alert_type": "unauthorized_tab",
            "message": "Student opened unauthorized documentation site during closed-book exam.",
            "severity": "high",
        }
        res = client.post("/alerts", json=payload)
        assert res.status_code == 201, res.text
        data = res.json()
        assert data["student_id"] == student_id
        assert data["exam_id"] == exam_id
        assert data["alert_type"] == "unauthorized_tab"
        assert data["severity"] == "high"
        assert data["status"] == "unresolved"
        assert "timestamp" in data
        assert "id" in data


def test_create_alert_missing_fields():
    """Verify validation error when required alert fields are missing."""
    with TestClient(app) as client:
        # Missing message and alert_type
        res = client.post("/alerts", json={"student_id": "STU-1", "exam_id": str(ObjectId())})
        assert res.status_code == 422


def test_create_alert_invalid_ids():
    """Verify error handling on malformed and non-existent IDs."""
    with TestClient(app) as client:
        # 1. Malformed exam ID
        res_bad_exam = client.post(
            "/alerts",
            json={
                "student_id": "STU-1",
                "exam_id": "bad-exam-hex",
                "alert_type": "tab_switch",
                "message": "Alert message",
            },
        )
        assert res_bad_exam.status_code == 400

        # 2. Non-existent valid ObjectId
        fake_exam = str(ObjectId())
        res_no_exam = client.post(
            "/alerts",
            json={
                "student_id": "STU-1",
                "exam_id": fake_exam,
                "alert_type": "tab_switch",
                "message": "Alert message",
            },
        )
        assert res_no_exam.status_code == 404
        assert "exam not found" in res_no_exam.json()["detail"].lower()

        # 3. Unregistered student for existing exam
        headers, _, exam_id, _ = setup_exam_and_student(client)
        res_unregistered = client.post(
            "/alerts",
            json={
                "student_id": "UNREGISTERED-STUDENT-999",
                "exam_id": exam_id,
                "alert_type": "tab_switch",
                "message": "Alert message",
            },
        )
        assert res_unregistered.status_code == 404
        assert "not registered" in res_unregistered.json()["detail"].lower()


def test_retrieve_alerts_and_filtering():
    """Verify alert retrieval by exam and teacher, including status and severity filters."""
    with TestClient(app) as client:
        headers, _, exam_id, student_id = setup_exam_and_student(client, "Prof. FilterTest")

        # Create Alert 1: severity high, stays unresolved
        res1 = client.post(
            "/alerts",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "alert_type": "audio_noise",
                "message": "Persistent background speech detected.",
                "severity": "high",
            },
        )
        alert1_id = res1.json()["id"]

        # Create Alert 2: severity low, acknowledge it
        res2 = client.post(
            "/alerts",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "alert_type": "window_blur",
                "message": "Minor window focus loss.",
                "severity": "low",
            },
        )
        alert2_id = res2.json()["id"]
        client.patch(f"/alerts/{alert2_id}/acknowledge", headers=headers)

        # 1. Query all alerts for teacher
        res_all = client.get("/alerts", headers=headers)
        assert res_all.status_code == 200
        all_alerts = res_all.json()
        assert len(all_alerts) >= 2

        # 2. Filter by status: unresolved
        res_unresolved = client.get(f"/alerts?exam_id={exam_id}&status=unresolved", headers=headers)
        assert res_unresolved.status_code == 200
        unres = res_unresolved.json()
        assert any(a["id"] == alert1_id for a in unres)
        assert not any(a["id"] == alert2_id for a in unres)

        # 3. Filter by severity: low
        res_low = client.get(f"/alerts?exam_id={exam_id}&severity=low", headers=headers)
        assert res_low.status_code == 200
        low_alerts = res_low.json()
        assert any(a["id"] == alert2_id for a in low_alerts)
        assert not any(a["id"] == alert1_id for a in low_alerts)

        # 4. Path-based retrieval: GET /exams/{exam_id}/alerts
        res_path = client.get(f"/exams/{exam_id}/alerts", headers=headers)
        assert res_path.status_code == 200
        assert len(res_path.json()) >= 2


def test_acknowledge_and_resolve_alert():
    """Verify state transitions: acknowledge, resolve, and custom status updates."""
    with TestClient(app) as client:
        headers, _, exam_id, student_id = setup_exam_and_student(client, "Prof. ActionTester")

        # Create alert
        res_create = client.post(
            "/alerts",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "alert_type": "face_missing",
                "message": "Examinee face not detected by webcam.",
                "severity": "medium",
            },
        )
        alert_id = res_create.json()["id"]
        assert res_create.json()["status"] == "unresolved"

        # 1. Acknowledge alert -> 200 OK
        res_ack = client.patch(f"/alerts/{alert_id}/acknowledge", headers=headers)
        assert res_ack.status_code == 200
        assert res_ack.json()["status"] == "acknowledged"

        # 2. Resolve alert -> 200 OK
        res_res = client.patch(f"/alerts/{alert_id}/resolve", headers=headers)
        assert res_res.status_code == 200
        assert res_res.json()["status"] == "resolved"

        # 3. Revert to unresolved via standard PATCH /status -> 200 OK
        res_patch = client.patch(
            f"/alerts/{alert_id}/status",
            json={"status": "unresolved"},
            headers=headers,
        )
        assert res_patch.status_code == 200
        assert res_patch.json()["status"] == "unresolved"

        # 4. Reject invalid status value -> 400 Bad Request
        res_invalid = client.patch(
            f"/alerts/{alert_id}/status",
            json={"status": "invalid_status_value"},
            headers=headers,
        )
        assert res_invalid.status_code == 400
        assert "invalid status" in res_invalid.json()["detail"].lower()


def test_alerts_unauthorized_and_cross_teacher_access():
    """Verify cross-teacher isolation and unauthenticated access prevention."""
    with TestClient(app) as client:
        headers_owner, _, exam_id, student_id = setup_exam_and_student(client, "Prof. RealOwner")
        headers_other, _ = get_authenticated_teacher_client(client, "Prof. Snooper")

        res_create = client.post(
            "/alerts",
            json={
                "student_id": student_id,
                "exam_id": exam_id,
                "alert_type": "multiple_faces",
                "message": "Multiple faces detected in video stream.",
                "severity": "critical",
            },
        )
        alert_id = res_create.json()["id"]

        # 1. Other teacher cannot query alerts for this exam -> 403 Forbidden
        res_query = client.get(f"/alerts?exam_id={exam_id}", headers=headers_other)
        assert res_query.status_code == 403

        res_path = client.get(f"/exams/{exam_id}/alerts", headers=headers_other)
        assert res_path.status_code == 403

        # 2. Other teacher cannot modify alert status -> 403 Forbidden
        res_modify = client.patch(f"/alerts/{alert_id}/acknowledge", headers=headers_other)
        assert res_modify.status_code == 403

        # 3. Unauthenticated request -> 401 Unauthorized
        res_unauth = client.get("/alerts")
        assert res_unauth.status_code == 401

        # 4. Malformed alert ID -> 400
        res_bad_id = client.patch("/alerts/malformed-alert-id/acknowledge", headers=headers_owner)
        assert res_bad_id.status_code == 400

        # 5. Non-existent alert ID -> 404
        fake_alert_id = str(ObjectId())
        res_not_found = client.patch(f"/alerts/{fake_alert_id}/acknowledge", headers=headers_owner)
        assert res_not_found.status_code == 404

