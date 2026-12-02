"""Tests for Teacher Authentication, Registration, and JWT Security."""

import sys
import uuid
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.security import create_access_token, hash_password, verify_password
from app.main import app


def test_password_hashing():
    """Verify password hashing and verification using bcrypt."""
    password = "secret_teacher_password"
    hashed = hash_password(password)

    assert hashed != password
    assert verify_password(password, hashed) is True
    assert verify_password("wrong_password", hashed) is False


def test_jwt_token_creation():
    """Verify access token generation and payload structure."""
    token = create_access_token(data={"sub": "test_teacher_id", "email": "teacher@exam.edu"})
    assert isinstance(token, str)
    assert len(token) > 20


def test_teacher_registration_and_login_flow():
    """Verify complete registration, duplicate handling, login, and protected /auth/me profile."""
    with TestClient(app) as client:
        # Generate a unique email for test isolation and idempotency
        unique_id = uuid.uuid4().hex[:8]
        test_email = f"prof_{unique_id}@university.edu"

        # 1. Register a new teacher
        reg_payload = {
            "name": "Prof. Charles Babbage",
            "email": test_email,
            "password": "DifferenceEngine1822!",
            "role": "teacher",
        }
        res_reg = client.post("/auth/register", json=reg_payload)
        assert res_reg.status_code == 201, res_reg.text
        data_reg = res_reg.json()
        assert data_reg["name"] == "Prof. Charles Babbage"
        assert data_reg["email"] == test_email
        assert data_reg["role"] == "teacher"
        assert "id" in data_reg
        # Ensure password or hash is never exposed
        assert "password" not in data_reg
        assert "password_hash" not in data_reg

        # 2. Test duplicate registration prevention
        res_dup = client.post("/auth/register", json=reg_payload)
        assert res_dup.status_code == 400
        assert "already registered" in res_dup.json()["detail"].lower()

        # 3. Login with correct credentials
        login_payload = {
            "email": test_email,
            "password": "DifferenceEngine1822!",
        }
        res_login = client.post("/auth/login", json=login_payload)
        assert res_login.status_code == 200, res_login.text
        token_data = res_login.json()
        assert "access_token" in token_data
        assert token_data["token_type"] == "bearer"
        access_token = token_data["access_token"]

        # 4. Login with invalid password
        res_wrong_pw = client.post("/auth/login", json={"email": test_email, "password": "WrongPassword!"})
        assert res_wrong_pw.status_code == 401
        assert "invalid" in res_wrong_pw.json()["detail"].lower()

        # 5. Login with non-existent email
        res_no_user = client.post("/auth/login", json={"email": "nobody@nowhere.com", "password": "any"})
        assert res_no_user.status_code == 401

        # 6. Access protected /auth/me with valid Bearer token
        headers = {"Authorization": f"Bearer {access_token}"}
        res_me = client.get("/auth/me", headers=headers)
        assert res_me.status_code == 200
        profile = res_me.json()
        assert profile["email"] == test_email
        assert profile["name"] == "Prof. Charles Babbage"
        assert "password" not in profile

        # 7. Access /auth/me without token -> 401
        res_unauth = client.get("/auth/me")
        assert res_unauth.status_code == 401

        # 8. Access /auth/me with forged token -> 401
        res_forged = client.get("/auth/me", headers={"Authorization": "Bearer forged.invalid.token"})
        assert res_forged.status_code == 401
