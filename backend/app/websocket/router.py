"""WebSocket Routes for Teacher Live Examination Monitoring."""

from datetime import datetime, timezone
import json
import logging
from typing import Optional
from bson import ObjectId
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from pymongo import ReturnDocument

from app.core.security import verify_teacher_token
from app.database.connection import db_manager
from app.websocket.manager import ws_manager

logger = logging.getLogger(__name__)

router = APIRouter(tags=["WebSocket Monitoring"])


async def handle_monitoring_ws(
    websocket: WebSocket,
    exam_id: str,
    token: Optional[str] = None,
):
    """Authenticate teacher, verify exam ownership, and stream real-time exam telemetry."""
    # 1. Resolve authentication token (Query param preferred, header fallback)
    auth_token = token
    if not auth_token:
        auth_header = websocket.headers.get("authorization")
        if auth_header and auth_header.lower().startswith("bearer "):
            auth_token = auth_header.split(" ", 1)[1].strip()
        elif not auth_token:
            sec_protocol = websocket.headers.get("sec-websocket-protocol")
            if sec_protocol:
                auth_token = sec_protocol.strip()

    # 2. Authenticate token
    teacher = await verify_teacher_token(auth_token)
    if not teacher:
        logger.warning("Rejected WebSocket connection: missing or invalid credentials")
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # 3. Validate exam ID format
    if not ObjectId.is_valid(exam_id):
        logger.warning("Rejected WebSocket connection: invalid exam_id '%s'", exam_id)
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # 4. Verify database availability
    db = db_manager.get_database()
    if db is None:
        logger.error("Rejected WebSocket connection: database unavailable")
        await websocket.close(code=status.WS_1011_INTERNAL_ERROR)
        return

    # 5. Verify exam existence and teacher ownership
    exam_doc = await db["exams"].find_one({"_id": ObjectId(exam_id)})
    if not exam_doc:
        logger.warning("Rejected WebSocket connection: exam '%s' not found", exam_id)
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    if exam_doc.get("teacher_id") != teacher.id:
        logger.warning(
            "Forbidden WebSocket connection: teacher '%s' is not the owner of exam '%s'",
            teacher.id,
            exam_id,
        )
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # 6. Establish and register connection
    await ws_manager.connect(websocket=websocket, exam_id=exam_id, teacher_id=teacher.id)

    # 7. Listen loop for client heartbeats and messages
    try:
        while True:
            text_data = await websocket.receive_text()
            # Handle text or JSON heartbeat pings
            handled = False
            try:
                parsed = json.loads(text_data)
                if isinstance(parsed, dict):
                    if parsed.get("type") == "ping" or parsed.get("event") == "ping":
                        await websocket.send_json({
                            "event": "pong",
                            "timestamp": datetime.now(timezone.utc).isoformat(),
                        })
                        handled = True
                    elif parsed.get("event") == "webrtc_signal":
                        sig_data = parsed.get("data", {})
                        target_student = sig_data.get("student_id") or sig_data.get("studentId")
                        await ws_manager.relay_teacher_signal(exam_id, target_student, sig_data)
                        handled = True
                    elif parsed.get("type") in ("answer", "teacher_ice", "request_offer"):
                        target_student = parsed.get("student_id") or parsed.get("studentId")
                        await ws_manager.relay_teacher_signal(exam_id, target_student, parsed)
                        handled = True
            except (json.JSONDecodeError, ValueError):
                pass

            if not handled and text_data.strip().lower() == "ping":
                await websocket.send_json({
                    "event": "pong",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                })

    except WebSocketDisconnect:
        logger.info("Teacher %s disconnected from exam stream %s", teacher.id, exam_id)
        ws_manager.disconnect(websocket)
    except Exception as exc:
        logger.error("WebSocket connection encountered error: %s", exc)
        ws_manager.disconnect(websocket)


@router.websocket("/ws/monitoring/{exam_id}")
async def exam_monitoring_stream(
    websocket: WebSocket,
    exam_id: str,
    token: Optional[str] = Query(None),
):
    """Primary WebSocket endpoint for live exam telemetry and alert notifications."""
    await handle_monitoring_ws(websocket=websocket, exam_id=exam_id, token=token)


@router.websocket("/ws/exams/{exam_id}")
async def exam_stream_alias(
    websocket: WebSocket,
    exam_id: str,
    token: Optional[str] = Query(None),
):
    """Alias WebSocket endpoint for backward compatibility."""
    await handle_monitoring_ws(websocket=websocket, exam_id=exam_id, token=token)


@router.websocket("/ws/signaling/{exam_id}/{student_id}")
async def student_signaling_stream(
    websocket: WebSocket,
    exam_id: str,
    student_id: str,
):
    """WebSocket endpoint for student WebRTC screen-share signaling across LAN."""
    if not exam_id or not student_id:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await ws_manager.connect_student(websocket=websocket, exam_id=exam_id, student_id=student_id)

    try:
        while True:
            text_data = await websocket.receive_text()
            try:
                parsed = json.loads(text_data)
                if isinstance(parsed, dict):
                    if parsed.get("type") == "ping" or parsed.get("event") == "ping":
                        await websocket.send_json({
                            "event": "pong",
                            "timestamp": datetime.now(timezone.utc).isoformat(),
                        })
                        continue
                    # Relay student signal to teacher room
                    await ws_manager.relay_student_signal(
                        exam_id=exam_id,
                        student_id=student_id,
                        message=parsed,
                    )
            except (json.JSONDecodeError, ValueError):
                pass
    except WebSocketDisconnect:
        logger.info("Student %s disconnected from screen signaling in exam %s", student_id, exam_id)
    except Exception as exc:
        logger.error("Student signaling WebSocket error for student %s: %s", student_id, exc)
    finally:
        await ws_manager.disconnect_student(websocket)

        # Mark student device offline if no newer active signaling socket remains
        if not ws_manager.is_student_connected(exam_id, student_id):
            db = db_manager.get_database()
            if db is not None:
                try:
                    query_conditions = [{"student_identifier": str(student_id)}]
                    if ObjectId.is_valid(student_id):
                        query_conditions.append({"_id": ObjectId(student_id)})

                    now = datetime.now(timezone.utc)
                    updated_doc = await db["devices"].find_one_and_update(
                        {"exam_id": str(exam_id), "$or": query_conditions},
                        {"$set": {"connection_status": "offline", "last_seen": now}},
                        return_document=ReturnDocument.AFTER,
                    )
                    if updated_doc:
                        await ws_manager.broadcast_to_exam(
                            str(exam_id),
                            {
                                "event": "device_status_updated",
                                "data": {
                                    "id": str(updated_doc["_id"]),
                                    "student_name": updated_doc["student_name"],
                                    "student_identifier": updated_doc["student_identifier"],
                                    "device_name": updated_doc["device_name"],
                                    "exam_id": updated_doc["exam_id"],
                                    "connection_status": updated_doc["connection_status"],
                                    "last_seen": updated_doc["last_seen"],
                                    "registered_at": updated_doc.get("registered_at"),
                                },
                                "timestamp": now.isoformat(),
                            },
                        )
                except Exception as exc:
                    logger.warning(
                        "Failed to update offline presence for student %s in exam %s: %s",
                        student_id,
                        exam_id,
                        exc,
                    )


