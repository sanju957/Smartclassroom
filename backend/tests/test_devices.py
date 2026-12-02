"""Tests for Student and Device Management APIs."""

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


def get_authenticated_teacher_client(client: TestClient, teacher_name: str = "Prof. DeviceTest"):
    """Helper to create and authenticate a test teacher."""
    unique = uuid.uuid4().hex[:8]
    email = f"teacher_device_{unique}@university.edu"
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


def create_test_exam(client: TestClient, headers: dict) -> str:
    """Helper to create an exam and return its ID."""
    res = client.post(
        "/exams",
        json={"title": "Operating Systems Exam", "duration": 120},
        headers=headers,
    )
    assert res.status_code == 201
    return res.json()["id"]


def test_register_student_device_success():
    """Verify student client can register and connect to an active exam."""
    with TestClient(app) as client:
        headers, _ = get_authenticated_teacher_client(client, "Prof. Tanenbaum")
        exam_id = create_test_exam(client, headers)

        payload = {
            "student_name": "Linus Torvalds",
            "student_identifier": "CS-LINUX-91",
            "device_name": "Workstation-Alpha-01",
            "exam_id": exam_id,
        }
        response = client.post("/devices/register", json=payload)
        assert response.status_code == 201, response.text
        data = response.json()
        assert data["student_name"] == "Linus Torvalds"
        assert data["student_identifier"] == "CS-LINUX-91"
        assert data["device_name"] == "Workstation-Alpha-01"
        assert data["exam_id"] == exam_id
        assert data["connection_status"] == "online"
        assert "id" in data


def test_register_device_invalid_exam_id():
    """Verify registration fails with 400 for malformed ID and 404 for non-existent exam."""
    with TestClient(app) as client:
        # 1. Malformed exam ID
        res_bad = client.post(
            "/devices/register",
            json={
                "student_name": "Ken Thompson",
                "student_identifier": "CS-UNIX-69",
                "device_name": "PDP-11",
                "exam_id": "not-a-valid-id",
            },
        )
        assert res_bad.status_code == 400

        # 2. Non-existent valid ObjectId
        fake_id = str(ObjectId())
        res_missing = client.post(
            "/devices/register",
            json={
                "student_name": "Ken Thompson",
                "student_identifier": "CS-UNIX-69",
                "device_name": "PDP-11",
                "exam_id": fake_id,
            },
        )
        assert res_missing.status_code == 404
        assert "not found" in res_missing.json()["detail"].lower()


def test_list_students_for_exam():
    """Verify teacher can list students registered for their exam, with ownership enforcement."""
    with TestClient(app) as client:
        headers_owner, _ = get_authenticated_teacher_client(client, "Prof. Owner")
        headers_other, _ = get_authenticated_teacher_client(client, "Prof. Other")

        exam_id = create_test_exam(client, headers_owner)

        # Register two students
        client.post(
            "/devices/register",
            json={
                "student_name": "Dennis Ritchie",
                "student_identifier": "C-DEV-72",
                "device_name": "Bell-Lab-01",
                "exam_id": exam_id,
            },
        )
        client.post(
            "/devices/register",
            json={
                "student_name": "Brian Kernighan",
                "student_identifier": "AWK-DEV-77",
                "device_name": "Bell-Lab-02",
                "exam_id": exam_id,
            },
        )

        # Owner lists students -> 200 OK
        res = client.get(f"/exams/{exam_id}/students", headers=headers_owner)
        assert res.status_code == 200
        students = res.json()
        assert len(students) >= 2
        names = [s["student_name"] for s in students]
        assert "Dennis Ritchie" in names
        assert "Brian Kernighan" in names

        # Other teacher tries to list -> 403 Forbidden
        res_forbidden = client.get(f"/exams/{exam_id}/students", headers=headers_other)
        assert res_forbidden.status_code == 403

        # Invalid exam ID format -> 400
        res_bad = client.get("/exams/invalid-id/students", headers=headers_owner)
        assert res_bad.status_code == 400


def test_update_device_status():
    """Verify updating device status to online/offline, ID validation, and error handling."""
    with TestClient(app) as client:
        headers, _ = get_authenticated_teacher_client(client, "Prof. Network")
        exam_id = create_test_exam(client, headers)

        reg_res = client.post(
            "/devices/register",
            json={
                "student_name": "Grace Hopper",
                "student_identifier": "COBOL-59",
                "device_name": "UNIVAC-I",
                "exam_id": exam_id,
            },
        )
        device_id = reg_res.json()["id"]

        # 1. Update status to offline -> 200 OK
        res_offline = client.patch(f"/devices/{device_id}/status", json={"status": "offline"})
        assert res_offline.status_code == 200
        assert res_offline.json()["connection_status"] == "offline"

        # 2. Update status back to online -> 200 OK
        res_online = client.patch(f"/devices/{device_id}/status", json={"status": "online"})
        assert res_online.status_code == 200
        assert res_online.json()["connection_status"] == "online"

        # 3. Invalid status value -> 422
        res_invalid = client.patch(f"/devices/{device_id}/status", json={"status": "away"})
        assert res_invalid.status_code == 422

        # 4. Malformed device ID -> 400
        res_bad_id = client.patch("/devices/malformed-id/status", json={"status": "offline"})
        assert res_bad_id.status_code == 400

        # 5. Non-existent valid ObjectId -> 404
        fake_id = str(ObjectId())
        res_not_found = client.patch(f"/devices/{fake_id}/status", json={"status": "offline"})
        assert res_not_found.status_code == 404


def test_register_device_with_exam_code():
    """Verify device registration using exam_code (case-insensitive) and validation."""
    with TestClient(app) as client:
        headers, _ = get_authenticated_teacher_client(client, "Prof. CodeTester")
        res_exam = client.post(
            "/exams",
            json={"title": "Cloud Computing Exam", "duration": 90},
            headers=headers,
        )
        assert res_exam.status_code == 201
        exam_id = res_exam.json()["id"]
        exam_code = res_exam.json()["exam_code"]
        assert exam_code is not None

        # 1. Register with exam_code (using lowercase with extra whitespace)
        res_reg = client.post(
            "/devices/register",
            json={
                "student_name": "Ada Lovelace",
                "student_identifier": "CS-ADA-1815",
                "device_name": "Analytical-Engine",
                "exam_code": f"  {exam_code.lower()}  ",
            },
        )
        assert res_reg.status_code == 201
        dev_data = res_reg.json()
        assert dev_data["student_name"] == "Ada Lovelace"
        assert dev_data["exam_id"] == exam_id

        # 2. Register with invalid exam_code -> 404
        res_invalid = client.post(
            "/devices/register",
            json={
                "student_name": "Ada Lovelace",
                "student_identifier": "CS-ADA-1815",
                "device_name": "Analytical-Engine",
                "exam_code": "EG-FAKE",
            },
        )
        assert res_invalid.status_code == 404
        assert "invalid exam code" in res_invalid.json()["detail"].lower()

        # 3. Register with neither exam_id nor exam_code -> 422
        res_empty = client.post(
            "/devices/register",
            json={
                "student_name": "Ada Lovelace",
                "student_identifier": "CS-ADA-1815",
                "device_name": "Analytical-Engine",
            },
        )
        assert res_empty.status_code == 422


