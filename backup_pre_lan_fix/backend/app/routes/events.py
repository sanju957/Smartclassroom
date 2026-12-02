"""Monitoring Telemetry Event Routes."""

import logging
from typing import List
from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_teacher
from app.schemas.event import MonitoringEventCreate, MonitoringEventResponse
from app.schemas.teacher import TeacherResponse
from app.services.event_service import event_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/events", tags=["Events"])


@router.post(
    "",
    response_model=MonitoringEventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a student telemetry event",
)
async def record_monitoring_event(payload: MonitoringEventCreate):
    """Ingest, validate, and store student client monitoring event."""
    event = await event_service.record_event(payload)

    return MonitoringEventResponse(
        id=str(event.id),
        student_id=event.student_id,
        exam_id=event.exam_id,
        event_type=event.event_type,
        application_name=event.application_name,
        description=event.description,
        timestamp=event.timestamp,
    )


@router.get(
    "",
    response_model=List[MonitoringEventResponse],
    status_code=status.HTTP_200_OK,
    summary="List events for an examination",
)
async def list_events_by_query(
    exam_id: str = Query(..., description="ID of the examination to retrieve events for"),
    skip: int = Query(0, ge=0, description="Records to skip for pagination"),
    limit: int = Query(200, ge=1, le=1000, description="Maximum records to return"),
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Retrieve audit events for an exam owned by the authenticated teacher via query parameter with pagination."""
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
