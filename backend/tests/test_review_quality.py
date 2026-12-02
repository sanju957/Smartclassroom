"""Tests for Code Quality, Edge Cases, Reconnection, and Pagination."""

from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import uuid
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.security import create_access_token
from app.database.connection import db_manager
from app.main import app


def create_test_teacher(client: TestClient, label: str = "Quality"):
    """Helper to register and login a test teacher."""
    unique = uuid.uuid4().hex[:8]
    email = f"prof_{label.lower()}_{unique}@academy.edu"
    password = "StrongPassword99!"

    reg = client.post("/auth/register", json={"name": f"Prof. {label}", "email": email, "password": password})
    assert reg.status_code == 201
    teacher_id = reg.json()["id"]

    login = client.post("/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    return token, headers, teacher_id


def test_real_mongodb_ping_and_connection():
    """Verify live connectivity and ping command execution on real MongoDB."""
    with TestClient(app) as client:
        res = client.get("/")
        assert res.status_code == 200
        data = res.json()
        assert data["database"]["name"] == "exam_monitoring_db"
        assert data["database"]["connected"] is True
        assert db_manager.is_connected is True


def test_device_reconnection_idempotency():
    """Verify student reconnection updates existing device without duplicating roster."""
    with TestClient(app) as client:
        _, headers, _ = create_test_teacher(client, "RosterProf")

        # 1. Create Exam
        exam_res = client.post("/exams", json={"title": "Algorithms 101", "duration": 60}, headers=headers)
        assert exam_res.status_code == 201
        exam_id = exam_res.json()["id"]

        student_id = f"ROLL-{uuid.uuid4().hex[:6]}"

        # 2. Initial Student Registration
        res1 = client.post(
            "/devices/register",
            json={
                "student_name": "Ada Lovelace",
                "student_identifier": student_id,
                "device_name": "Babbage-Engine-01",
                "exam_id": exam_id,
            },
        )
        assert res1.status_code == 201
        dev_id1 = res1.json()["id"]

        # 3. Disconnect simulation
        client.patch(f"/devices/{dev_id1}/status", json={"connection_status": "offline"})

        # 4. Student reconnects via register endpoint
        res2 = client.post(
            "/devices/register",
            json={
                "student_name": "Ada Lovelace",
                "student_identifier": student_id,
                "device_name": "Babbage-Engine-01-Reboot",
                "exam_id": exam_id,
            },
        )
        assert res2.status_code == 201
        dev_id2 = res2.json()["id"]
        assert dev_id1 == dev_id2
        assert res2.json()["connection_status"] == "online"
        assert res2.json()["device_name"] == "Babbage-Engine-01-Reboot"

        # 5. Verify teacher student list has exactly 1 entry, not 2
        roster_res = client.get(f"/exams/{exam_id}/students", headers=headers)
        assert roster_res.status_code == 200
        matching = [s for s in roster_res.json() if s["student_identifier"] == student_id]
        assert len(matching) == 1


def test_pagination_limits_and_skips():
    """Verify limit and skip query parameters for paginated endpoints."""
    with TestClient(app) as client:
        _, headers, _ = create_test_teacher(client, "Paginator")

        # Create 3 exams
        for i in range(3):
            res = client.post("/exams", json={"title": f"Exam Part {i}", "duration": 45}, headers=headers)
            assert res.status_code == 201

        # Query page 1 (limit 2, skip 0)
        page1_res = client.get("/exams?limit=2&skip=0", headers=headers)
        assert page1_res.status_code == 200
        page1 = page1_res.json()
        assert len(page1) == 2

        # Query page 2 (limit 2, skip 2)
        page2_res = client.get("/exams?limit=2&skip=2", headers=headers)
        assert page2_res.status_code == 200
        page2 = page2_res.json()
        assert len(page2) == 1

        # Check disjoint items
        page1_ids = {item["id"] for item in page1}
        page2_ids = {item["id"] for item in page2}
        assert page1_ids.isdisjoint(page2_ids)


def test_expired_and_corrupt_jwt_tokens():
    """Verify expired and corrupt JWT tokens are rejected with HTTP 401."""
    with TestClient(app) as client:
        # 1. Expired Token
        expired_token = create_access_token(
            data={"sub": "any_teacher_id"},
            expires_delta=timedelta(seconds=-10),
        )
        res_expired = client.get("/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
        assert res_expired.status_code == 401
        assert "expired" in res_expired.json()["detail"].lower()

        # 2. Corrupt / truncated Token
        res_corrupt = client.get("/auth/me", headers={"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.corrupt"})
        assert res_corrupt.status_code == 401


def test_bcrypt_long_password_handling():
    """Verify passwords longer than 72 bytes are safely hashed without crashing bcrypt."""
    long_pass = "VeryLongSecurePassphraseThatExceedsTheBcrypt72ByteLimitByHavingMoreThanEightyCharsTotal"
    assert len(long_pass.encode("utf-8")) > 72

    from app.core.security import hash_password, verify_password
    hashed = hash_password(long_pass)
    assert verify_password(long_pass, hashed) is True
    assert verify_password("Wrong" + long_pass, hashed) is False

    with TestClient(app) as client:
        unique = uuid.uuid4().hex[:8]
        email = f"longpass_{unique}@academy.edu"
        reg = client.post(
            "/auth/register",
            json={"name": "Prof. LongPass", "email": email, "password": long_pass},
        )
        assert reg.status_code == 201

        login = client.post("/auth/login", json={"email": email, "password": long_pass})
        assert login.status_code == 200
        assert "access_token" in login.json()
