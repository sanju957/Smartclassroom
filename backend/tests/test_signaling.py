"""Tests for Student WebRTC Screen-Sharing Signaling Endpoint."""

import sys
from pathlib import Path
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app


def test_student_signaling_connect_and_ready():
    """Verify student connecting to /ws/signaling receives signaling_ready frame."""
    client = TestClient(app)
    exam_id = "65a123456789abcdef012345"
    student_id = "student_signaling_test"

    with client.websocket_connect(f"/ws/signaling/{exam_id}/{student_id}") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "signaling_ready"
        assert msg["exam_id"] == exam_id
        assert msg["student_id"] == student_id


def test_student_signaling_ping_pong():
    """Verify student signaling WebSocket responds to ping."""
    client = TestClient(app)
    exam_id = "65a123456789abcdef012345"
    student_id = "student_ping_test"

    with client.websocket_connect(f"/ws/signaling/{exam_id}/{student_id}") as ws:
        ready = ws.receive_json()
        assert ready["type"] == "signaling_ready"

        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["event"] == "pong"

