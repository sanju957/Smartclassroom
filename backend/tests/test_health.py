"""Health Check, Configuration, & CORS Tests."""

import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Ensure backend root is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.main import app


def test_settings_loaded():
    """Verify application configuration loads expected default environment variables."""
    assert settings.PROJECT_NAME == "Examination Monitoring System"
    assert settings.DATABASE_NAME == "exam_monitoring_db"
    assert "http://localhost:5173" in settings.ALLOWED_ORIGINS


def test_health_check_endpoint():
    """Verify health check endpoint returns 200 OK and valid status json."""
    with TestClient(app) as client:
        response = client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "environment" in data
        assert "database" in data
        assert data["database"]["name"] == "exam_monitoring_db"
        assert data["database"]["connected"] is True


def test_cors_headers():
    """Verify CORS headers are returned for allowed frontend and Vercel preview origins."""
    with TestClient(app) as client:
        response = client.get("/", headers={"Origin": "http://localhost:5173"})
        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"

        vercel_res = client.get("/health", headers={"Origin": "https://examguard-preview.vercel.app"})
        assert vercel_res.status_code == 200
        assert vercel_res.headers.get("access-control-allow-origin") == "https://examguard-preview.vercel.app"
        assert vercel_res.json() == {"status": "ok", "service": "examguard-backend"}


def test_cloud_env_aliases_and_certifi():
    """Verify CORS_ORIGINS / JWT_SECRET aliases and certifi import."""
    import certifi
    from app.core.config import Settings

    assert certifi.where()
    cloud_settings = Settings(
        _env_file=None,
        JWT_SECRET="cloud-jwt-secret",
        JWT_ALGORITHM="HS256",
        CORS_ORIGINS="https://examguard.vercel.app, https://localhost:5173",
    )
    assert cloud_settings.SECRET_KEY == "cloud-jwt-secret"
    assert cloud_settings.ALLOWED_ORIGINS == [
        "https://examguard.vercel.app",
        "https://localhost:5173",
    ]
