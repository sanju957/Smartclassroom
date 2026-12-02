"""Examination Management Routes."""

from datetime import datetime, timezone
import logging
from typing import List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import get_current_teacher
from app.database.connection import db_manager
from app.models.exam import Exam
from app.schemas.exam import (
    ExamCreateRequest,
    ExamResponse,
    ExamStatusUpdateRequest,
)
from app.schemas.alert import AlertResponse
from app.schemas.device import DeviceResponse
from app.schemas.event import MonitoringEventResponse
from app.schemas.teacher import TeacherResponse
from app.services.alert_service import alert_service
from app.services.event_service import event_service
from app.websocket.manager import ws_manager

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/exams", tags=["Examinations"])

VALID_STATUSES = {"scheduled", "active", "completed", "cancelled"}


def parse_object_id(id_str: str, resource_name: str = "Exam") -> ObjectId:
    """Validate and convert string to BSON ObjectId."""
    if not ObjectId.is_valid(id_str):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {resource_name} ID format",
        )
    return ObjectId(id_str)


@router.post(
    "",
    response_model=ExamResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new examination",
)
async def create_exam(
    payload: ExamCreateRequest,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Create a new exam associated with the authenticated teacher."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    # Initialize Exam model
    exam = Exam(
        title=payload.title.strip(),
        duration=payload.duration,
        teacher_id=current_teacher.id,
        status="scheduled",
        start_time=payload.start_time,
        end_time=payload.end_time,
    )

    insert_result = await db["exams"].insert_one(exam.to_mongo(exclude_none=True))
    exam.id = str(insert_result.inserted_id)

    logger.info("Exam created: %s (ID: %s, Teacher: %s)", exam.title, exam.id, current_teacher.id)

    return ExamResponse(
        id=str(exam.id),
        title=exam.title,
        duration=exam.duration,
        status=exam.status,
        teacher_id=exam.teacher_id,
        start_time=exam.start_time,
        end_time=exam.end_time,
        created_at=exam.created_at,
    )


@router.get(
    "",
    response_model=List[ExamResponse],
    status_code=status.HTTP_200_OK,
    summary="List all examinations created by the authenticated teacher",
)
async def list_exams(
    skip: int = Query(0, ge=0, description="Records to skip for pagination"),
    limit: int = Query(100, ge=1, le=500, description="Maximum records to return"),
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Retrieve all exams belonging to the authenticated teacher with pagination."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    cursor = db["exams"].find({"teacher_id": current_teacher.id}).sort("created_at", -1).skip(skip).limit(limit)
    exams = []
    async for doc in cursor:
        exams.append(
            ExamResponse(
                id=str(doc["_id"]),
                title=doc["title"],
                duration=doc["duration"],
                status=doc["status"],
                teacher_id=doc["teacher_id"],
                start_time=doc.get("start_time"),
                end_time=doc.get("end_time"),
                created_at=doc.get("created_at"),
            )
        )

    return exams


@router.get(
    "/{exam_id}",
    response_model=ExamResponse,
    status_code=status.HTTP_200_OK,
    summary="Get single exam details",
)
async def get_exam(
    exam_id: str,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Retrieve a specific examination by ID. Enforces ownership check."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    oid = parse_object_id(exam_id)
    exam_doc = await db["exams"].find_one({"_id": oid})

    if not exam_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exam not found",
        )

    # Check that exam belongs to the authenticated teacher
    if exam_doc["teacher_id"] != current_teacher.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this exam",
        )

    return ExamResponse(
        id=str(exam_doc["_id"]),
        title=exam_doc["title"],
        duration=exam_doc["duration"],
        status=exam_doc["status"],
        teacher_id=exam_doc["teacher_id"],
        start_time=exam_doc.get("start_time"),
        end_time=exam_doc.get("end_time"),
        created_at=exam_doc.get("created_at"),
    )



@router.patch(
    "/{exam_id}/status",
    response_model=ExamResponse,
    status_code=status.HTTP_200_OK,
    summary="Update examination status",
)
@router.put(
    "/{exam_id}/status",
    response_model=ExamResponse,
    status_code=status.HTTP_200_OK,
    summary="Update examination status",
)
async def update_exam_status(
    exam_id: str,
    payload: ExamStatusUpdateRequest,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Update status for an exam owned by the teacher (scheduled, active, completed, cancelled)."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    normalized_status = payload.status.strip().lower()
    if normalized_status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{payload.status}'. Allowed options: {', '.join(sorted(VALID_STATUSES))}",
        )

    oid = parse_object_id(exam_id)
    exam_doc = await db["exams"].find_one({"_id": oid})

    if not exam_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exam not found",
        )

    if exam_doc["teacher_id"] != current_teacher.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to modify this exam",
        )

    # Perform status update
    await db["exams"].update_one(
        {"_id": oid},
        {"$set": {"status": normalized_status}},
    )

    exam_doc["status"] = normalized_status

    logger.info("Exam status updated: %s -> %s", exam_id, normalized_status)

    # Real-time WebSocket broadcast to subscribed teachers
    await ws_manager.broadcast_to_exam(
        exam_id,
        {
            "event": "exam_status_updated",
            "data": {
                "id": str(exam_doc["_id"]),
                "title": exam_doc["title"],
                "status": normalized_status,
            },
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )

    return ExamResponse(
        id=str(exam_doc["_id"]),
        title=exam_doc["title"],
        duration=exam_doc["duration"],
        status=exam_doc["status"],
        teacher_id=exam_doc["teacher_id"],
        start_time=exam_doc.get("start_time"),
        end_time=exam_doc.get("end_time"),
        created_at=exam_doc.get("created_at"),
    )



@router.get(
    "/{exam_id}/students",
    response_model=List[DeviceResponse],
    status_code=status.HTTP_200_OK,
    summary="List all students registered for an exam",
)
async def list_exam_students(
    exam_id: str,
    skip: int = Query(0, ge=0, description="Records to skip for pagination"),
    limit: int = Query(200, ge=1, le=1000, description="Maximum records to return"),
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Retrieve all students and devices registered for an examination owned by the teacher with pagination."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    oid = parse_object_id(exam_id)
    exam_doc = await db["exams"].find_one({"_id": oid})

    if not exam_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exam not found",
        )

    if exam_doc["teacher_id"] != current_teacher.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to view students for this exam",
        )

    cursor = db["devices"].find({"exam_id": exam_id}).sort("registered_at", 1).skip(skip).limit(limit)
    students = []
    async for doc in cursor:
        students.append(
            DeviceResponse(
                id=str(doc["_id"]),
                student_name=doc["student_name"],
                student_identifier=doc["student_identifier"],
                device_name=doc["device_name"],
                exam_id=doc["exam_id"],
                connection_status=doc["connection_status"],
                last_seen=doc["last_seen"],
                registered_at=doc.get("registered_at"),
            )
        )

    return students


@router.get(
    "/{exam_id}/events",
    response_model=List[MonitoringEventResponse],
    status_code=status.HTTP_200_OK,
    summary="List all telemetry events for an exam",
)
async def list_exam_events(
    exam_id: str,
    skip: int = Query(0, ge=0, description="Records to skip for pagination"),
    limit: int = Query(200, ge=1, le=1000, description="Maximum records to return"),
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Retrieve all monitoring audit events for an examination owned by the teacher with pagination."""
    events = await event_service.get_exam_events(exam_id=exam_id, teacher_id=current_teacher.id, skip=skip, limit=limit)

    return [
        MonitoringEventResponse(
            id=str(doc["_id"]),
            student_id=doc["student_id"],
            exam_id=doc["exam_id"],
            event_type=doc["event_type"],
            application_name=doc.get("application_name"),
            description=doc["description"],
            timestamp=doc["timestamp"],
        )
        for doc in events
    ]


@router.get(
    "/{exam_id}/alerts",
    response_model=List[AlertResponse],
    status_code=status.HTTP_200_OK,
    summary="List all security alerts for an exam",
)
async def list_exam_alerts(
    exam_id: str,
    status_filter: Optional[str] = None,
    severity: Optional[str] = None,
    skip: int = Query(0, ge=0, description="Records to skip for pagination"),
    limit: int = Query(200, ge=1, le=1000, description="Maximum records to return"),
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Retrieve all infraction alerts for an examination owned by the teacher with pagination."""
    alerts = await alert_service.get_teacher_alerts(
        teacher_id=current_teacher.id,
        exam_id=exam_id,
        alert_status=status_filter,
        severity=severity,
        skip=skip,
        limit=limit,
    )

    return [
        AlertResponse(
            id=str(doc["_id"]),
            student_id=doc["student_id"],
            exam_id=doc["exam_id"],
            alert_type=doc["alert_type"],
            message=doc["message"],
            severity=doc["severity"],
            status=doc["status"],
            timestamp=doc["timestamp"],
        )
        for doc in alerts
    ]
