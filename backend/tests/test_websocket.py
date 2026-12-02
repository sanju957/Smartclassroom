"""Tests for Real-Time Teacher WebSocket Communication."""

import sys
import uuid
from pathlib import Path
from bson import ObjectId
import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app
from app.websocket.manager import ws_manager


def create_authenticated_teacher(client: TestClient, name: str = "Prof. WSTester"):
    """Register and log in a test teacher, returning token and auth headers."""
    unique = uuid.uuid4().hex[:8]
    email = f"teacher_ws_{unique}@university.edu"
    password = "SecurePassword123!"

    reg_res = client.post(
        "/auth/register",
        json={"name": name, "email": email, "password": password, "role": "teacher"},
    )
    assert reg_res.status_code == 201
    teacher_id = reg_res.json()["id"]

    login_res = client.post("/auth/login", json={"email": email, "password": password})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    return token, headers, teacher_id


def setup_exam_environment(client: TestClient):
    """Helper to set up a teacher, an exam, and a student device."""
    token, headers, teacher_id = create_authenticated_teacher(client, "Prof. WebSocketMonitor")

    # Create Exam
    exam_res = client.post(
        "/exams",
        json={"title": "Cloud Architecture 301", "duration": 90},
        headers=headers,
    )
    assert exam_res.status_code == 201
    exam_id = exam_res.json()["id"]

    # Register Student Device
    student_id = f"STU-WS-{uuid.uuid4().hex[:6]}"
    dev_res = client.post(
        "/devices/register",
        json={
            "student_name": "Alan Turing",
            "student_identifier": student_id,
            "device_name": "Turing-Enigma-Machine",
            "exam_id": exam_id,
        },
    )
    assert dev_res.status_code == 201
    device_id = dev_res.json()["id"]

    return {
        "token": token,
        "headers": headers,
        "teacher_id": teacher_id,
        "exam_id": exam_id,
        "student_id": student_id,
        "device_id": device_id,
    }


def test_ws_connection_unauthenticated_rejected():
    """Verify WebSocket connection without a valid JWT token is rejected."""
    with TestClient(app) as client:
        # 1. No token at all
        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/monitoring/{ObjectId()}") as ws:
                pass
        assert exc_info.value.code == 1008

        # 2. Invalid / forged token
        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/monitoring/{ObjectId()}?token=bad_token_value") as ws:
                pass
        assert exc_info.value.code == 1008


def test_ws_connection_invalid_exam_id_rejected():
    """Verify connection is rejected when exam ID is malformed or non-existent."""
    with TestClient(app) as client:
        token, _, _ = create_authenticated_teacher(client)

        # Malformed ObjectId
        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/monitoring/not-an-oid?token={token}") as ws:
                pass
        assert exc_info.value.code == 1008

        # Valid ObjectId but non-existent exam
        non_existent_oid = str(ObjectId())
        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/monitoring/{non_existent_oid}?token={token}") as ws:
                pass
        assert exc_info.value.code == 1008


def test_ws_connection_unauthorized_teacher_rejected():
    """Verify a teacher cannot connect to another teacher's examination stream."""
    with TestClient(app) as client:
        # Teacher 1 creates Exam 1
        env1 = setup_exam_environment(client)
        exam_id = env1["exam_id"]

        # Teacher 2 attempts to connect to Exam 1
        teacher2_token, _, _ = create_authenticated_teacher(client, "Prof. Unauthorized")

        with pytest.raises(WebSocketDisconnect) as exc_info:
            with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={teacher2_token}") as ws:
                pass
        assert exc_info.value.code == 1008


def test_ws_connection_authorized_and_heartbeat():
    """Verify successful teacher connection and bidirectional heartbeat ping/pong."""
    with TestClient(app) as client:
        env = setup_exam_environment(client)
        exam_id = env["exam_id"]
        token = env["token"]

        with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={token}") as ws:
            # 1. Receive connection handshake frame
            init_msg = ws.receive_json()
            assert init_msg["event"] == "connected"
            assert init_msg["exam_id"] == exam_id
            assert init_msg["teacher_id"] == env["teacher_id"]
            assert "timestamp" in init_msg

            # 2. Text ping -> pong
            ws.send_text("ping")
            pong1 = ws.receive_json()
            assert pong1["event"] == "pong"
            assert "timestamp" in pong1

            # 3. JSON ping -> pong
            ws.send_json({"type": "ping"})
            pong2 = ws.receive_json()
            assert pong2["event"] == "pong"

            # 4. JSON event ping -> pong
            ws.send_json({"event": "ping"})
            pong3 = ws.receive_json()
            assert pong3["event"] == "pong"


def test_ws_alias_endpoint_success():
    """Verify alias route /ws/exams/{exam_id} functions identically."""
    with TestClient(app) as client:
        env = setup_exam_environment(client)
        exam_id = env["exam_id"]
        token = env["token"]

        with client.websocket_connect(f"/ws/exams/{exam_id}?token={token}") as ws:
            init_msg = ws.receive_json()
            assert init_msg["event"] == "connected"
            assert init_msg["exam_id"] == exam_id


def test_ws_student_joined_and_status_broadcast():
    """Verify student registration and device status changes are broadcast in real-time."""
    with TestClient(app) as client:
        token, headers, teacher_id = create_authenticated_teacher(client, "Prof. DeviceBroadcast")

        # Create exam
        exam_res = client.post("/exams", json={"title": "IoT Systems 101", "duration": 60}, headers=headers)
        assert exam_res.status_code == 201
        exam_id = exam_res.json()["id"]

        with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={token}") as ws:
            # Consume connection frame
            _ = ws.receive_json()

            # 1. Student connects / registers
            student_ident = f"STU-DEV-{uuid.uuid4().hex[:6]}"
            reg_res = client.post(
                "/devices/register",
                json={
                    "student_name": "Grace Hopper",
                    "student_identifier": student_ident,
                    "device_name": "Compiler-Dev-Station",
                    "exam_id": exam_id,
                },
            )
            assert reg_res.status_code == 201
            device_id = reg_res.json()["id"]

            broadcast = ws.receive_json()
            assert broadcast["event"] == "student_joined"
            assert broadcast["data"]["student_identifier"] == student_ident
            assert broadcast["data"]["connection_status"] == "online"

            # 2. Student device status changes to offline
            patch_res = client.patch(
                f"/devices/{device_id}/status",
                json={"connection_status": "offline"},
            )
            assert patch_res.status_code == 200

            status_broadcast = ws.receive_json()
            assert status_broadcast["event"] == "device_status_updated"
            assert status_broadcast["data"]["id"] == device_id
            assert status_broadcast["data"]["connection_status"] == "offline"


def test_ws_monitoring_event_broadcast():
    """Verify student telemetry / monitoring events are streamed live to the teacher."""
    with TestClient(app) as client:
        env = setup_exam_environment(client)
        exam_id = env["exam_id"]
        token = env["token"]
        student_id = env["student_id"]

        with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={token}") as ws:
            # Consume handshake
            _ = ws.receive_json()

            # Ingest student telemetry
            event_payload = {
                "student_id": student_id,
                "exam_id": exam_id,
                "event_type": "tab_switch",
                "application_name": "Google Chrome",
                "description": "Student switched away from examination window",
            }
            ev_res = client.post("/events", json=event_payload)
            assert ev_res.status_code == 201

            broadcast = ws.receive_json()
            assert broadcast["event"] == "monitoring_event"
            assert broadcast["data"]["event_type"] == "tab_switch"
            assert broadcast["data"]["student_id"] == env["device_id"]
            assert broadcast["data"]["application_name"] == "Google Chrome"

            alert_broadcast = ws.receive_json()
            assert alert_broadcast["event"] == "alert_created"
            assert alert_broadcast["data"]["student_id"] == env["device_id"]
            assert alert_broadcast["data"]["alert_type"] == "tab_switch"
            assert alert_broadcast["data"]["severity"] == "medium"


def test_ws_alert_lifecycle_broadcast():
    """Verify alert creation and teacher resolution updates stream live."""
    with TestClient(app) as client:
        env = setup_exam_environment(client)
        exam_id = env["exam_id"]
        token = env["token"]
        headers = env["headers"]
        student_id = env["student_id"]

        with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={token}") as ws:
            # Consume handshake
            _ = ws.receive_json()

            # 1. Trigger Alert
            alert_payload = {
                "student_id": student_id,
                "exam_id": exam_id,
                "alert_type": "unauthorized_application",
                "message": "Unauthorized discord process detected running in background",
                "severity": "high",
            }
            alert_res = client.post("/alerts", json=alert_payload)
            assert alert_res.status_code == 201
            alert_id = alert_res.json()["id"]

            create_broadcast = ws.receive_json()
            assert create_broadcast["event"] == "alert_created"
            assert create_broadcast["data"]["id"] == alert_id
            assert create_broadcast["data"]["severity"] == "high"
            assert create_broadcast["data"]["status"] == "unresolved"

            # 2. Teacher acknowledges the alert
            ack_res = client.patch(f"/alerts/{alert_id}/acknowledge", headers=headers)
            assert ack_res.status_code == 200

            ack_broadcast = ws.receive_json()
            assert ack_broadcast["event"] == "alert_status_updated"
            assert ack_broadcast["data"]["id"] == alert_id
            assert ack_broadcast["data"]["status"] == "acknowledged"

            # 3. Teacher resolves the alert
            res_res = client.patch(f"/alerts/{alert_id}/resolve", headers=headers)
            assert res_res.status_code == 200

            res_broadcast = ws.receive_json()
            assert res_broadcast["event"] == "alert_status_updated"
            assert res_broadcast["data"]["id"] == alert_id
            assert res_broadcast["data"]["status"] == "resolved"


def test_ws_exam_status_update_broadcast():
    """Verify exam lifecycle status updates are broadcast in real-time."""
    with TestClient(app) as client:
        env = setup_exam_environment(client)
        exam_id = env["exam_id"]
        token = env["token"]
        headers = env["headers"]

        with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={token}") as ws:
            _ = ws.receive_json()

            # Update exam status to active
            patch_res = client.patch(
                f"/exams/{exam_id}/status",
                json={"status": "active"},
                headers=headers,
            )
            assert patch_res.status_code == 200

            broadcast = ws.receive_json()
            assert broadcast["event"] == "exam_status_updated"
            assert broadcast["data"]["id"] == exam_id
            assert broadcast["data"]["status"] == "active"


def test_ws_multiple_connections_and_disconnect_cleanup():
    """Verify multiple browser windows can monitor the same exam and disconnect gracefully."""
    with TestClient(app) as client:
        env = setup_exam_environment(client)
        exam_id = env["exam_id"]
        token = env["token"]
        student_id = env["student_id"]

        with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={token}") as ws1:
            _ = ws1.receive_json()
            assert ws_manager.get_active_count(exam_id) == 1

            with client.websocket_connect(f"/ws/monitoring/{exam_id}?token={token}") as ws2:
                _ = ws2.receive_json()
                assert ws_manager.get_active_count(exam_id) == 2

                # Ingest event -> both should receive the broadcast
                client.post("/events", json={
                    "student_id": student_id,
                    "exam_id": exam_id,
                    "event_type": "heartbeat",
                    "description": "Routine client heartbeat",
                })

                msg1 = ws1.receive_json()
                msg2 = ws2.receive_json()

                assert msg1["event"] == "monitoring_event"
                assert msg2["event"] == "monitoring_event"
                assert msg1["data"]["event_type"] == "heartbeat"
                assert msg2["data"]["event_type"] == "heartbeat"

            # ws2 exited context and disconnected
            assert ws_manager.get_active_count(exam_id) == 1

        # ws1 exited context and disconnected
        assert ws_manager.get_active_count(exam_id) == 0

