"""Monitoring Event Service for Ingesting and Querying Student Telemetry."""

from datetime import datetime, timezone
import logging
from typing import List
from bson import ObjectId
from fastapi import HTTPException, status

from app.database.connection import db_manager
from app.models.event import MonitoringEvent
from app.schemas.event import MonitoringEventCreate
from app.websocket.manager import ws_manager

logger = logging.getLogger(__name__)

# Authorized event types for exam proctoring MVP
AUTHORIZED_EVENT_TYPES = {
    "tab_switch",
    "window_blur",
    "window_focus",
    "app_launched",
    "heartbeat",
    "network_disconnected",
    "network_reconnected",
    "fullscreen_exit",
}


def parse_object_id(id_str: str, resource_name: str = "Resource") -> ObjectId:
    """Validate and convert string to BSON ObjectId."""
    if not ObjectId.is_valid(id_str):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {resource_name} ID format",
        )
    return ObjectId(id_str)


class EventService:
    """Business logic for student telemetry events."""

    @staticmethod
    async def record_event(payload: MonitoringEventCreate) -> MonitoringEvent:
        """Validate, record, and persist a monitoring event from a student client."""
        db = db_manager.get_database()
        if db is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database service is unavailable",
            )

        # 1. Validate authorized event type
        normalized_event_type = payload.event_type.strip().lower()
        if normalized_event_type not in AUTHORIZED_EVENT_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid event type '{payload.event_type}'. Authorized types: {', '.join(sorted(AUTHORIZED_EVENT_TYPES))}",
            )

        # 2. Validate exam ID format & existence
        exam_oid = parse_object_id(payload.exam_id, resource_name="Exam")
        exam_doc = await db["exams"].find_one({"_id": exam_oid})
        if not exam_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Exam not found. Cannot log event for non-existent exam.",
            )

        # 3. Validate student/device association with the exam
        query_conditions = [{"student_identifier": payload.student_id}]
        if ObjectId.is_valid(payload.student_id):
            query_conditions.append({"_id": ObjectId(payload.student_id)})

        device_doc = await db["devices"].find_one({
            "exam_id": payload.exam_id,
            "$or": query_conditions,
        })

        if not device_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Student/device '{payload.student_id}' is not registered for exam '{payload.exam_id}'",
            )

        # 4. Generate timestamp and instantiate MonitoringEvent model
        now = datetime.now(timezone.utc)
        event_timestamp = payload.timestamp or now

        event = MonitoringEvent(
            student_id=payload.student_id,
            exam_id=payload.exam_id,
            event_type=normalized_event_type,
            application_name=payload.application_name,
            description=payload.description.strip(),
            timestamp=event_timestamp,
        )

        insert_result = await db["events"].insert_one(event.to_mongo(exclude_none=True))
        event.id = str(insert_result.inserted_id)

        # 5. Update last_seen on student device record
        await db["devices"].update_one(
            {"_id": device_doc["_id"]},
            {"$set": {"last_seen": now, "connection_status": "online"}},
        )

        logger.info(
            "Event recorded: %s (Type: %s, Student: %s, Exam: %s)",
            event.id,
            event.event_type,
            event.student_id,
            event.exam_id,
        )

        # Broadcast real-time event to subscribed teachers
        await ws_manager.broadcast_to_exam(
            event.exam_id,
            {
                "event": "monitoring_event",
                "data": {
                    "id": str(event.id),
                    "student_id": event.student_id,
                    "exam_id": event.exam_id,
                    "event_type": event.event_type,
                    "application_name": event.application_name,
                    "description": event.description,
                    "timestamp": event.timestamp.isoformat() if event.timestamp else now.isoformat(),
                },
                "timestamp": now.isoformat(),
            },
        )

        return event

    @staticmethod
    async def get_exam_events(exam_id: str, teacher_id: str, skip: int = 0, limit: int = 200) -> List[dict]:
        """Query and return all monitoring events for an exam owned by the teacher with pagination."""
        db = db_manager.get_database()
        if db is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database service is unavailable",
            )

        # 1. Validate exam ID format
        exam_oid = parse_object_id(exam_id, resource_name="Exam")

        # 2. Verify exam existence and teacher ownership
        exam_doc = await db["exams"].find_one({"_id": exam_oid})
        if not exam_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Exam not found",
            )

        if exam_doc["teacher_id"] != teacher_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to view monitoring events for this exam",
            )

        # 3. Retrieve events ordered newest first with pagination
        cursor = db["events"].find({"exam_id": exam_id}).sort("timestamp", -1).skip(skip).limit(limit)
        events = []
        async for doc in cursor:
            events.append(doc)

        return events


event_service = EventService()
