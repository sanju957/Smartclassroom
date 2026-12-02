"""Alert Management Routes."""

import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status

from app.core.security import get_current_teacher
from app.schemas.alert import (
    AlertCreateRequest,
    AlertResponse,
    AlertStatusUpdateRequest,
)
from app.schemas.teacher import TeacherResponse
from app.services.alert_service import alert_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.post(
    "",
    response_model=AlertResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a proctor security alert",
)
async def create_alert(payload: AlertCreateRequest):
    """Create a new infraction alert with default status 'unresolved'."""
    alert = await alert_service.create_alert(payload)

    return AlertResponse(
        id=str(alert.id),
        student_id=alert.student_id,
        exam_id=alert.exam_id,
        alert_type=alert.alert_type,
        message=alert.message,
        severity=alert.severity,
        status=alert.status,
        timestamp=alert.timestamp,
    )


@router.get(
    "",
    response_model=List[AlertResponse],
    status_code=status.HTTP_200_OK,
    summary="List alerts for the authenticated teacher's exams",
)
async def list_alerts(
    exam_id: Optional[str] = Query(None, description="Optional exam ID filter"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status: unresolved, acknowledged, resolved"),
    severity: Optional[str] = Query(None, description="Filter by severity: low, medium, high, critical"),
    skip: int = Query(0, ge=0, description="Records to skip for pagination"),
    limit: int = Query(200, ge=1, le=1000, description="Maximum records to return"),
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Retrieve all alerts belonging to the authenticated teacher's examinations, with optional filters and pagination."""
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


@router.patch(
    "/{alert_id}/status",
    response_model=AlertResponse,
    status_code=status.HTTP_200_OK,
    summary="Update alert status",
)
@router.put(
    "/{alert_id}/status",
    response_model=AlertResponse,
    status_code=status.HTTP_200_OK,
    summary="Update alert status",
)
async def update_alert_status(
    alert_id: str,
    payload: AlertStatusUpdateRequest,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Update alert resolution status (unresolved, acknowledged, resolved)."""
    updated_doc = await alert_service.update_alert_status(
        alert_id=alert_id,
        new_status=payload.status,
        teacher_id=current_teacher.id,
    )

    return AlertResponse(
        id=str(updated_doc["_id"]),
        student_id=updated_doc["student_id"],
        exam_id=updated_doc["exam_id"],
        alert_type=updated_doc["alert_type"],
        message=updated_doc["message"],
        severity=updated_doc["severity"],
        status=updated_doc["status"],
        timestamp=updated_doc["timestamp"],
    )


@router.patch(
    "/{alert_id}/acknowledge",
    response_model=AlertResponse,
    status_code=status.HTTP_200_OK,
    summary="Acknowledge an alert",
)
async def acknowledge_alert(
    alert_id: str,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Convenience endpoint to acknowledge an alert."""
    updated_doc = await alert_service.update_alert_status(
        alert_id=alert_id,
        new_status="acknowledged",
        teacher_id=current_teacher.id,
    )

    return AlertResponse(
        id=str(updated_doc["_id"]),
        student_id=updated_doc["student_id"],
        exam_id=updated_doc["exam_id"],
        alert_type=updated_doc["alert_type"],
        message=updated_doc["message"],
        severity=updated_doc["severity"],
        status=updated_doc["status"],
        timestamp=updated_doc["timestamp"],
    )


@router.patch(
    "/{alert_id}/resolve",
    response_model=AlertResponse,
    status_code=status.HTTP_200_OK,
    summary="Resolve an alert",
)
async def resolve_alert(
    alert_id: str,
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Convenience endpoint to resolve an alert."""
    updated_doc = await alert_service.update_alert_status(
        alert_id=alert_id,
        new_status="resolved",
        teacher_id=current_teacher.id,
    )

    return AlertResponse(
        id=str(updated_doc["_id"]),
        student_id=updated_doc["student_id"],
        exam_id=updated_doc["exam_id"],
        alert_type=updated_doc["alert_type"],
        message=updated_doc["message"],
        severity=updated_doc["severity"],
        status=updated_doc["status"],
        timestamp=updated_doc["timestamp"],
    )
