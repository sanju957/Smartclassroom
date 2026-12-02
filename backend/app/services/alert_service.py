"""Alert Management Service for Exam Infractions and Proctor Notifications."""

from datetime import datetime, timezone
import logging
from typing import List, Optional
from bson import ObjectId
from fastapi import HTTPException, status
from pymongo import ReturnDocument

from app.database.connection import db_manager
from app.models.alert import Alert
from app.schemas.alert import AlertCreateRequest
from app.websocket.manager import ws_manager

logger = logging.getLogger(__name__)

ALLOWED_STATUSES = {"unresolved", "acknowledged", "resolved"}
ALLOWED_SEVERITIES = {"low", "medium", "high", "critical"}


def parse_object_id(id_str: str, resource_name: str = "Resource") -> ObjectId:
    """Validate and convert string to BSON ObjectId."""
    if not ObjectId.is_valid(id_str):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {resource_name} ID format",
        )
    return ObjectId(id_str)


class AlertService:
    """Business logic for security infraction alerts."""

    @staticmethod
    async def create_alert(payload: AlertCreateRequest) -> Alert:
        """Validate student/exam association and persist a new alert with status 'unresolved'."""
        db = db_manager.get_database()
        if db is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database service is unavailable",
            )

        # 1. Validate exam ID format & existence
        exam_oid = parse_object_id(payload.exam_id, resource_name="Exam")
        exam_doc = await db["exams"].find_one({"_id": exam_oid})
        if not exam_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Exam not found. Cannot create alert for non-existent exam.",
            )

        # 2. Validate student/device association with the exam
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

        # 3. Normalize severity
        normalized_severity = payload.severity.strip().lower()
        if normalized_severity not in ALLOWED_SEVERITIES:
            normalized_severity = "medium"

        now = datetime.now(timezone.utc)
        alert = Alert(
            student_id=payload.student_id,
            exam_id=payload.exam_id,
            alert_type=payload.alert_type.strip(),
            message=payload.message.strip(),
            severity=normalized_severity,
            status="unresolved",
            timestamp=now,
        )

        insert_result = await db["alerts"].insert_one(alert.to_mongo(exclude_none=True))
        alert.id = str(insert_result.inserted_id)

        logger.info(
            "Alert created: %s (Type: %s, Severity: %s, Student: %s, Exam: %s)",
            alert.id,
            alert.alert_type,
            alert.severity,
            alert.student_id,
            alert.exam_id,
        )

        # Broadcast real-time alert creation to subscribed teachers
        await ws_manager.broadcast_to_exam(
            alert.exam_id,
            {
                "event": "alert_created",
                "data": {
                    "id": str(alert.id),
                    "student_id": alert.student_id,
                    "exam_id": alert.exam_id,
                    "alert_type": alert.alert_type,
                    "message": alert.message,
                    "severity": alert.severity,
                    "status": alert.status,
                    "timestamp": alert.timestamp.isoformat() if alert.timestamp else now.isoformat(),
                },
                "timestamp": now.isoformat(),
            },
        )

        return alert

    @staticmethod
    async def get_teacher_alerts(
        teacher_id: str,
        exam_id: Optional[str] = None,
        alert_status: Optional[str] = None,
        severity: Optional[str] = None,
        skip: int = 0,
        limit: int = 200,
    ) -> List[dict]:
        """Query alerts belonging to examinations owned by the authenticated teacher with pagination."""
        db = db_manager.get_database()
        if db is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database service is unavailable",
            )

        # 1. Determine target exam IDs and enforce teacher ownership
        if exam_id:
            exam_oid = parse_object_id(exam_id, resource_name="Exam")
            exam_doc = await db["exams"].find_one({"_id": exam_oid})
            if not exam_doc:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Exam not found",
                )
            if exam_doc["teacher_id"] != teacher_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not have access to view alerts for this exam",
                )
            target_exam_ids = [exam_id]
        else:
            # Find all exams created by this teacher
            cursor = db["exams"].find({"teacher_id": teacher_id}, {"_id": 1})
            target_exam_ids = [str(doc["_id"]) async for doc in cursor]

        if not target_exam_ids:
            return []

        # 2. Build query filter
        query: dict = {"exam_id": {"$in": target_exam_ids}}

        if alert_status:
            normalized_status = alert_status.strip().lower()
            if normalized_status in ALLOWED_STATUSES:
                query["status"] = normalized_status

        if severity:
            normalized_sev = severity.strip().lower()
            if normalized_sev in ALLOWED_SEVERITIES:
                query["severity"] = normalized_sev

        # 3. Retrieve alerts sorted newest first with pagination
        cursor = db["alerts"].find(query).sort("timestamp", -1).skip(skip).limit(limit)
        alerts = []
        async for doc in cursor:
            alerts.append(doc)

        return alerts

    @staticmethod
    async def update_alert_status(
        alert_id: str,
        new_status: str,
        teacher_id: str,
    ) -> dict:
        """Update resolution status of an alert (unresolved, acknowledged, resolved)."""
        db = db_manager.get_database()
        if db is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database service is unavailable",
            )

        normalized_status = new_status.strip().lower()
        if normalized_status not in ALLOWED_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid status '{new_status}'. Allowed options: {', '.join(sorted(ALLOWED_STATUSES))}",
            )

        alert_oid = parse_object_id(alert_id, resource_name="Alert")
        alert_doc = await db["alerts"].find_one({"_id": alert_oid})
        if not alert_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Alert not found",
            )

        # Verify teacher ownership of the associated exam
        exam_oid = parse_object_id(alert_doc["exam_id"], resource_name="Exam")
        exam_doc = await db["exams"].find_one({"_id": exam_oid})
        if not exam_doc or exam_doc["teacher_id"] != teacher_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to modify alerts for this exam",
            )

        updated_doc = await db["alerts"].find_one_and_update(
            {"_id": alert_oid},
            {"$set": {"status": normalized_status}},
            return_document=ReturnDocument.AFTER,
        )

        logger.info("Alert %s status updated to: %s by teacher %s", alert_id, normalized_status, teacher_id)

        # Broadcast real-time alert status update to subscribed teachers
        now = datetime.now(timezone.utc)
        await ws_manager.broadcast_to_exam(
            updated_doc["exam_id"],
            {
                "event": "alert_status_updated",
                "data": {
                    "id": str(updated_doc["_id"]),
                    "student_id": updated_doc["student_id"],
                    "exam_id": updated_doc["exam_id"],
                    "alert_type": updated_doc["alert_type"],
                    "message": updated_doc["message"],
                    "severity": updated_doc["severity"],
                    "status": updated_doc["status"],
                    "timestamp": updated_doc.get("timestamp"),
                },
                "timestamp": now.isoformat(),
            },
        )

        return updated_doc


alert_service = AlertService()
