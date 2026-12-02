"""Examination Management Routes."""

from datetime import datetime, timezone
import logging
import secrets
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
    GenerateQuestionsRequest,
)
from app.schemas.alert import AlertResponse
from app.schemas.device import DeviceResponse
from app.schemas.event import MonitoringEventResponse
from app.schemas.teacher import TeacherResponse
from app.services.alert_service import alert_service
from app.services.event_service import event_service
from app.services.question_generator import VALID_DIFFICULTIES, generate_questions
from app.websocket.manager import ws_manager

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/exams", tags=["Examinations"])
api_router = APIRouter(prefix="/api/exams", tags=["Examinations API"])

VALID_STATUSES = {"scheduled", "active", "completed", "cancelled"}
EXAM_CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"]


def _build_exam_response(exam_obj, exam_id: Optional[str] = None, code: Optional[str] = None) -> ExamResponse:
    """Construct ExamResponse consistently from either an Exam model or Mongo document."""
    if isinstance(exam_obj, dict):
        questions = exam_obj.get("questions") or []
        return ExamResponse(
            id=str(exam_id or exam_obj["_id"]),
            title=exam_obj["title"],
            duration=exam_obj["duration"],
            status=exam_obj["status"],
            teacher_id=exam_obj["teacher_id"],
            exam_code=code if code is not None else exam_obj.get("exam_code"),
            subject=exam_obj.get("subject") or "General Computer Science",
            num_questions=exam_obj.get("num_questions") or (len(questions) if questions else 10),
            difficulty_level=exam_obj.get("difficulty_level") or "semester",
            question_count=len(questions),
            start_time=exam_obj.get("start_time"),
            end_time=exam_obj.get("end_time"),
            created_at=exam_obj.get("created_at"),
        )
    questions = exam_obj.questions or []
    return ExamResponse(
        id=str(exam_id or exam_obj.id),
        title=exam_obj.title,
        duration=exam_obj.duration,
        status=exam_obj.status,
        teacher_id=exam_obj.teacher_id,
        exam_code=code if code is not None else exam_obj.exam_code,
        subject=exam_obj.subject or "General Computer Science",
        num_questions=exam_obj.num_questions or 10,
        difficulty_level=exam_obj.difficulty_level or "semester",
        question_count=len(questions),
        start_time=exam_obj.start_time,
        end_time=exam_obj.end_time,
        created_at=exam_obj.created_at,
    )


def _sanitize_questions_for_student(questions: list) -> list:
    """Return questions without correct_index or explanation so students cannot inspect answers."""
    sanitized = []
    for idx, q in enumerate(questions or []):
        sanitized.append({
            "index": idx,
            "question": q.get("question", ""),
            "options": list(q.get("options", [])),
        })
    return sanitized


async def generate_unique_exam_code(db) -> str:
    """Generate a unique human-friendly exam code in EG-XXXX format (excludes 0, O, 1, I)."""
    for _ in range(100):
        code = "EG-" + "".join(secrets.choice(EXAM_CODE_CHARS) for _ in range(4))
        existing = await db["exams"].find_one({"exam_code": code})
        if not existing:
            return code
    return f"EG-{secrets.token_hex(2).upper()}"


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

    # Generate unique human-friendly exam code
    exam_code = await generate_unique_exam_code(db)

    normalized_diff = (payload.difficulty_level or "semester").strip().lower()
    if normalized_diff not in VALID_DIFFICULTIES:
        normalized_diff = "semester"

    stored_questions = [q.model_dump() for q in payload.questions] if payload.questions else []

    # Initialize Exam model
    exam = Exam(
        title=payload.title.strip(),
        duration=payload.duration,
        teacher_id=current_teacher.id,
        status="scheduled",
        exam_code=exam_code,
        subject=(payload.subject or "General Computer Science").strip(),
        num_questions=payload.num_questions or (len(stored_questions) if stored_questions else 10),
        difficulty_level=normalized_diff,
        questions=stored_questions,
        start_time=payload.start_time,
        end_time=payload.end_time,
    )

    insert_result = await db["exams"].insert_one(exam.to_mongo(exclude_none=True))
    exam.id = str(insert_result.inserted_id)

    logger.info("Exam created: %s (ID: %s, Code: %s, Teacher: %s)", exam.title, exam.id, exam.exam_code, current_teacher.id)

    return _build_exam_response(exam)


@router.post(
    "/generate-questions",
    status_code=status.HTTP_200_OK,
    summary="Generate researched MCQs for an examination",
)
@api_router.post(
    "/generate-questions",
    status_code=status.HTTP_200_OK,
    summary="Generate researched MCQs for an examination",
)
async def generate_exam_questions(
    payload: GenerateQuestionsRequest,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Generate topic-accurate MCQs matching subject, question count, and difficulty level."""
    return await generate_questions(
        subject=payload.subject,
        num_questions=payload.num_questions,
        difficulty_level=payload.difficulty_level,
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
        code = doc.get("exam_code")
        if not code:
            code = await generate_unique_exam_code(db)
            await db["exams"].update_one({"_id": doc["_id"]}, {"$set": {"exam_code": code}})

        exams.append(_build_exam_response(doc, code=code))

    return exams


@router.get(
    "/code/{exam_code}",
    status_code=status.HTTP_200_OK,
    summary="Look up exam details by student exam code",
)
async def get_exam_by_code(exam_code: str):
    """Public endpoint to verify and retrieve exam info by exam_code (answers stripped)."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    code = exam_code.strip().upper()
    doc = await db["exams"].find_one({"exam_code": code})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid Exam Code. Please check the code provided by your instructor.",
        )

    return {
        "exam_id": str(doc["_id"]),
        "exam_code": doc.get("exam_code", code),
        "title": doc["title"],
        "subject": doc.get("subject") or "General Computer Science",
        "difficulty_level": doc.get("difficulty_level") or "semester",
        "num_questions": doc.get("num_questions") or len(doc.get("questions") or []),
        "status": doc.get("status", "scheduled"),
        "duration": doc.get("duration", 60),
        "questions": _sanitize_questions_for_student(doc.get("questions") or []),
    }


@router.get(
    "/{exam_id}/paper",
    status_code=status.HTTP_200_OK,
    summary="Fetch student-safe exam paper without answer key",
)
@api_router.get(
    "/{exam_id}/paper",
    status_code=status.HTTP_200_OK,
    summary="Fetch student-safe exam paper without answer key",
)
async def get_student_exam_paper(exam_id: str):
    """Return examination questions for examinees with correct_index and explanation removed."""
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

    questions = exam_doc.get("questions") or []
    return {
        "exam_id": str(exam_doc["_id"]),
        "exam_code": exam_doc.get("exam_code"),
        "title": exam_doc["title"],
        "subject": exam_doc.get("subject") or "General Computer Science",
        "difficulty_level": exam_doc.get("difficulty_level") or "semester",
        "duration": exam_doc.get("duration", 60),
        "status": exam_doc.get("status", "scheduled"),
        "questions": _sanitize_questions_for_student(questions),
    }


@router.get(
    "/{exam_id}/answer-key",
    status_code=status.HTTP_200_OK,
    summary="Get complete question paper, answer key, and explanations (Teacher only)",
)
@api_router.get(
    "/{exam_id}/answer-key",
    status_code=status.HTTP_200_OK,
    summary="Get complete question paper, answer key, and explanations (Teacher only)",
)
async def get_exam_answer_key(
    exam_id: str,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Return complete questions, correct answers (A/B/C/D + text), and explanations for the owning teacher."""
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
            detail="You do not have access to this exam's answer key",
        )

    raw_questions = exam_doc.get("questions") or []
    formatted_questions = []
    for idx, q in enumerate(raw_questions):
        opts = list(q.get("options", []))
        c_idx = int(q.get("correct_index", 0)) if opts else 0
        if c_idx < 0 or c_idx >= len(opts):
            c_idx = 0
        formatted_questions.append({
            "number": idx + 1,
            "question": q.get("question", ""),
            "options": opts,
            "correct_index": c_idx,
            "correct_letter": OPTION_LETTERS[c_idx] if c_idx < len(OPTION_LETTERS) else "A",
            "correct_answer": opts[c_idx] if opts else "",
            "explanation": q.get("explanation", ""),
        })

    return {
        "exam_id": str(exam_doc["_id"]),
        "title": exam_doc["title"],
        "subject": exam_doc.get("subject") or "General Computer Science",
        "difficulty_level": exam_doc.get("difficulty_level") or "semester",
        "exam_code": exam_doc.get("exam_code"),
        "duration": exam_doc.get("duration", 60),
        "total_questions": len(formatted_questions),
        "questions": formatted_questions,
    }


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

    code = exam_doc.get("exam_code")
    if not code:
        code = await generate_unique_exam_code(db)
        await db["exams"].update_one({"_id": exam_doc["_id"]}, {"$set": {"exam_code": code}})

    return _build_exam_response(exam_doc, code=code)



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

    return _build_exam_response(exam_doc)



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
