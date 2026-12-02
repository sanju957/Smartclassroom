"""WebSocket Connection Manager for Real-Time Proctoring Stream."""

from datetime import datetime, timezone
import logging
from typing import Any, Dict, Set
from bson import ObjectId
from fastapi import WebSocket

logger = logging.getLogger(__name__)


def serialize_ws_message(data: Any) -> Any:
    """Recursively convert BSON ObjectIds, datetimes, and Pydantic models to JSON-safe primitives."""
    if isinstance(data, dict):
        return {str(k): serialize_ws_message(v) for k, v in data.items()}
    elif isinstance(data, (list, tuple, set)):
        return [serialize_ws_message(v) for v in data]
    elif isinstance(data, datetime):
        return data.isoformat()
    elif isinstance(data, ObjectId):
        return str(data)
    elif hasattr(data, "model_dump"):
        return serialize_ws_message(data.model_dump())
    return data


class ConnectionManager:
    """Manages active teacher WebSocket connections partitioned by exam session."""

    def __init__(self):
        # exam_id -> set of active WebSockets (teachers)
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # websocket -> connection metadata dict
        self.connection_info: Dict[WebSocket, dict] = {}
        # exam_id -> dict of { student_id: WebSocket } for WebRTC signaling
        self.student_connections: Dict[str, Dict[str, WebSocket]] = {}
        # student websocket -> connection metadata dict
        self.student_info: Dict[WebSocket, dict] = {}

    async def connect(self, websocket: WebSocket, exam_id: str, teacher_id: str):
        """Accept WebSocket connection and register it in the designated exam room."""
        try:
            await websocket.accept()
        except Exception as e:
            logger.debug("WebSocket accept: %s", e)

        exam_key = str(exam_id)
        if exam_key not in self.active_connections:
            self.active_connections[exam_key] = set()

        self.active_connections[exam_key].add(websocket)
        self.connection_info[websocket] = {
            "exam_id": exam_key,
            "teacher_id": teacher_id,
            "connected_at": datetime.now(timezone.utc),
        }

        logger.info(
            "Teacher %s connected to exam stream %s (Room connections: %d)",
            teacher_id,
            exam_key,
            len(self.active_connections[exam_key]),
        )

        # Send initial confirmation handshake frame
        await websocket.send_json(
            serialize_ws_message({
                "event": "connected",
                "exam_id": exam_key,
                "teacher_id": teacher_id,
                "message": "Connected to real-time examination stream",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
        )

    def disconnect(self, websocket: WebSocket):
        """Remove a WebSocket connection and clean up room state."""
        info = self.connection_info.pop(websocket, None)
        if info:
            exam_key = info["exam_id"]
            if exam_key in self.active_connections:
                self.active_connections[exam_key].discard(websocket)
                if not self.active_connections[exam_key]:
                    del self.active_connections[exam_key]
            logger.info("WebSocket disconnected for exam room %s", exam_key)

    async def broadcast_to_exam(self, exam_id: str, message: dict):
        """Broadcast JSON payload to all active teacher connections in an examination room."""
        exam_key = str(exam_id)
        if exam_key not in self.active_connections:
            return

        serialized = serialize_ws_message(message)
        stale_connections = []

        # Iterate over a shallow copy of room connections
        for ws in list(self.active_connections[exam_key]):
            try:
                await ws.send_json(serialized)
            except Exception as err:
                logger.warning("Failed to broadcast message to WebSocket in room %s: %s", exam_key, err)
                stale_connections.append(ws)

        # Clean up any dead connections encountered
        for ws in stale_connections:
            self.disconnect(ws)

    async def send_personal_message(self, websocket: WebSocket, message: dict):
        """Send a direct JSON message to a specific WebSocket client."""
        try:
            await websocket.send_json(serialize_ws_message(message))
        except Exception as err:
            logger.warning("Failed to send direct message: %s", err)
            self.disconnect(websocket)

    def get_active_count(self, exam_id: str) -> int:
        """Return count of active connections for an exam room."""
        return len(self.active_connections.get(str(exam_id), set()))

    def get_total_connections(self) -> int:
        """Return total active connections across all rooms."""
        return len(self.connection_info)

    async def connect_student(self, websocket: WebSocket, exam_id: str, student_id: str):
        """Accept student WebRTC signaling WebSocket connection and register it."""
        try:
            await websocket.accept()
        except Exception as e:
            logger.debug("Student WebSocket accept: %s", e)

        exam_key = str(exam_id)
        s_id = str(student_id)

        if exam_key not in self.student_connections:
            self.student_connections[exam_key] = {}

        prev_ws = self.student_connections[exam_key].get(s_id)
        if prev_ws and prev_ws != websocket:
            try:
                await prev_ws.close()
            except Exception:
                pass

        self.student_connections[exam_key][s_id] = websocket
        self.student_info[websocket] = {
            "exam_id": exam_key,
            "student_id": s_id,
            "connected_at": datetime.now(timezone.utc),
        }

        logger.info("Student %s registered for signaling in exam room %s", s_id, exam_key)
        await websocket.send_json(
            serialize_ws_message({
                "type": "signaling_ready",
                "exam_id": exam_key,
                "student_id": s_id,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
        )

    def is_student_connected(self, exam_id: str, student_id: str) -> bool:
        """Return True if an active signaling WebSocket is still registered for (exam_id, student_id)."""
        exam_key = str(exam_id)
        s_id = str(student_id)
        return self.student_connections.get(exam_key, {}).get(s_id) is not None

    async def disconnect_student(self, websocket: WebSocket):
        """Remove a student signaling WebSocket and notify teachers if no newer socket replaced it."""
        info = self.student_info.pop(websocket, None)
        if info:
            exam_key = info["exam_id"]
            s_id = info["student_id"]
            replaced_by_newer = False
            if exam_key in self.student_connections:
                current_ws = self.student_connections[exam_key].get(s_id)
                if current_ws is None or current_ws is websocket:
                    self.student_connections[exam_key].pop(s_id, None)
                    if not self.student_connections[exam_key]:
                        del self.student_connections[exam_key]
                else:
                    replaced_by_newer = True
            logger.info("Student %s removed from signaling for exam room %s", s_id, exam_key)
            if not replaced_by_newer:
                await self.broadcast_to_exam(
                    exam_key,
                    {
                        "event": "webrtc_signal",
                        "data": {
                            "exam_id": exam_key,
                            "student_id": s_id,
                            "type": "stopped",
                        },
                    },
                )

    async def relay_student_signal(self, exam_id: str, student_id: str, message: dict):
        """Relay WebRTC signaling message (offer, ice_candidate, stopped) from student to teacher room."""
        exam_key = str(exam_id)
        s_id = str(student_id)
        payload = {
            "event": "webrtc_signal",
            "data": {
                "exam_id": exam_key,
                "student_id": s_id,
                **message,
            },
        }
        await self.broadcast_to_exam(exam_key, payload)

    async def relay_teacher_signal(self, exam_id: str, student_id: Any, message: dict):
        """Relay WebRTC signaling message (answer, teacher_ice, request_offer) from teacher to student(s)."""
        exam_key = str(exam_id)
        if exam_key not in self.student_connections:
            return

        serialized = serialize_ws_message(message)

        if student_id:
            s_id = str(student_id)
            student_ws = self.student_connections[exam_key].get(s_id)
            if student_ws:
                try:
                    await student_ws.send_json(serialized)
                except Exception as err:
                    logger.warning("Failed to forward signal to student %s: %s", s_id, err)
                    await self.disconnect_student(student_ws)
        else:
            stale = []
            for s_id, ws in list(self.student_connections[exam_key].items()):
                try:
                    await ws.send_json(serialized)
                except Exception as err:
                    logger.warning("Failed to broadcast signal to student %s: %s", s_id, err)
                    stale.append(ws)
            for ws in stale:
                await self.disconnect_student(ws)


# Global singleton WebSocket connection manager
ws_manager = ConnectionManager()
