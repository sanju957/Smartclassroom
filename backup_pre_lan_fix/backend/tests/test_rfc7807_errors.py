"""Tests for RFC 7807 Problem Details Error Responses."""

import sys
import uuid
from pathlib import Path
from bson import ObjectId
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app

PROBLEM_JSON = "application/problem+json"


def create_authenticated_teacher(client: TestClient, label: str = "RFC"):
    """Helper to register and login a test teacher."""
    unique = uuid.uuid4().hex[:8]
    email = f"teacher_rfc_{unique}@university.edu"
    password = "SecurePassword123!"

    reg = client.post("/auth/register", json={"name": f"Prof. {label}", "email": email, "password": password})
    assert reg.status_code == 201
    teacher_id = reg.json()["id"]

    login = client.post("/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    return token, headers, teacher_id


def test_400_bad_request_rfc7807():
    """Verify 400 Bad Request returns application/problem+json with RFC 7807 structure."""
    with TestClient(app) as client:
        # Invalid ObjectId format triggers HTTP 400
        res = client.post(
            "/devices/register",
            json={
                "student_name": "Test Student",
                "student_identifier": "STU-001",
                "device_name": "Lab-PC-01",
                "exam_id": "not-a-valid-oid",
            },
        )
        assert res.status_code == 400
        assert res.headers["content-type"] == PROBLEM_JSON

        body = res.json()
        assert body["type"] == "about:blank"
        assert body["title"] == "Bad Request"
        assert body["status"] == 400
        assert "invalid" in body["detail"].lower()
        assert body["instance"] == "/devices/register"


def test_401_unauthorized_rfc7807():
    """Verify 401 Unauthorized returns application/problem+json with headers preserved."""
    with TestClient(app) as client:
        res = client.get("/auth/me")
        assert res.status_code == 401
        assert res.headers["content-type"] == PROBLEM_JSON
        assert res.headers.get("www-authenticate") == "Bearer"

        body = res.json()
        assert body["type"] == "about:blank"
        assert body["title"] == "Unauthorized"
        assert body["status"] == 401
        assert "missing or invalid" in body["detail"].lower()
        assert body["instance"] == "/auth/me"


def test_403_forbidden_rfc7807():
    """Verify 403 Forbidden returns application/problem+json on cross-teacher access."""
    with TestClient(app) as client:
        _, headers_t1, _ = create_authenticated_teacher(client, "Owner")
        _, headers_t2, _ = create_authenticated_teacher(client, "Intruder")

        # Teacher 1 creates exam
        exam_res = client.post("/exams", json={"title": "Discrete Math", "duration": 90}, headers=headers_t1)
        assert exam_res.status_code == 201
        exam_id = exam_res.json()["id"]

        # Teacher 2 attempts to view Teacher 1's exam
        res = client.get(f"/exams/{exam_id}", headers=headers_t2)
        assert res.status_code == 403
        assert res.headers["content-type"] == PROBLEM_JSON

        body = res.json()
        assert body["type"] == "about:blank"
        assert body["title"] == "Forbidden"
        assert body["status"] == 403
        assert "access" in body["detail"].lower()
        assert body["instance"] == f"/exams/{exam_id}"


def test_404_not_found_rfc7807():
    """Verify 404 Not Found returns application/problem+json for missing resources and routes."""
    with TestClient(app) as client:
        _, headers, _ = create_authenticated_teacher(client, "Finder")

        # 1. Non-existent exam
        fake_id = str(ObjectId())
        res_resource = client.get(f"/exams/{fake_id}", headers=headers)
        assert res_resource.status_code == 404
        assert res_resource.headers["content-type"] == PROBLEM_JSON

        body_res = res_resource.json()
        assert body_res["type"] == "about:blank"
        assert body_res["title"] == "Not Found"
        assert body_res["status"] == 404
        assert "not found" in body_res["detail"].lower()
        assert body_res["instance"] == f"/exams/{fake_id}"

        # 2. Non-existent route
        res_route = client.get("/api/v1/unknown-endpoint")
        assert res_route.status_code == 404
        assert res_route.headers["content-type"] == PROBLEM_JSON
        assert res_route.json()["title"] == "Not Found"
        assert res_route.json()["instance"] == "/api/v1/unknown-endpoint"


def test_422_validation_error_rfc7807():
    """Verify 422 Unprocessable Content returns application/problem+json with invalid_params."""
    with TestClient(app) as client:
        # Submit empty object missing required fields to /events
        res = client.post("/events", json={})
        assert res.status_code == 422
        assert res.headers["content-type"] == PROBLEM_JSON

        body = res.json()
        assert body["type"] == "about:blank"
        assert body["status"] == 422
        assert "invalid_params" in body
        assert isinstance(body["invalid_params"], list)
        assert len(body["invalid_params"]) > 0
        assert body["instance"] == "/events"

        # Verify invalid_params does not echo input values (no passwords/secrets)
        for param in body["invalid_params"]:
            assert "name" in param
            assert "reason" in param
            assert "input" not in param


def test_500_unhandled_exception_rfc7807_sanitized():
    """Verify unhandled exceptions return safe 500 without leaking stack traces or credentials."""
    with TestClient(app) as client:
        from fastapi import Request
        from app.core.errors import unhandled_exception_handler
        import asyncio

        # Directly invoke unhandled handler with simulated internal exception containing sensitive info
        fake_scope = {
            "type": "http",
            "method": "GET",
            "path": "/internal/crash-test",
            "headers": [],
        }
        fake_request = Request(fake_scope)
        sensitive_exception = RuntimeError("Connection failed to mongodb://admin:SuperSecretPassword123@db:27017")

        response = asyncio.run(unhandled_exception_handler(fake_request, sensitive_exception))
        assert response.status_code == 500
        assert response.media_type == PROBLEM_JSON

        import json
        body = json.loads(response.body.decode("utf-8"))
        assert body["type"] == "about:blank"
        assert body["title"] == "Internal Server Error"
        assert body["status"] == 500
        assert body["detail"] == "An internal server error occurred."
        assert body["instance"] == "/internal/crash-test"

        # Ensure no sensitive credentials leaked into client response
        raw_body_text = response.body.decode("utf-8")
        assert "SuperSecretPassword123" not in raw_body_text
        assert "mongodb://" not in raw_body_text
        assert "RuntimeError" not in raw_body_text
        assert "Traceback" not in raw_body_text


def test_success_responses_unaffected():
    """Verify successful responses remain standard application/json and maintain existing schemas."""
    with TestClient(app) as client:
        # 1. Root health check (200 OK)
        res_root = client.get("/")
        assert res_root.status_code == 200
        assert "application/json" in res_root.headers["content-type"]
        assert "application/problem+json" not in res_root.headers["content-type"]
        data = res_root.json()
        assert "message" in data
        assert "database" in data

        # 2. Registration (201 Created)
        unique = uuid.uuid4().hex[:8]
        res_reg = client.post(
            "/auth/register",
            json={
                "name": "Prof. SuccessTest",
                "email": f"success_{unique}@academy.edu",
                "password": "Password123!",
            },
        )
        assert res_reg.status_code == 201
        assert "application/json" in res_reg.headers["content-type"]
        reg_data = res_reg.json()
        assert "id" in reg_data
        assert "email" in reg_data

