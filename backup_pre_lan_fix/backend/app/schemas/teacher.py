"""Pydantic Schemas for Teacher Authentication & Accounts."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class TeacherRegisterRequest(BaseModel):
    """Payload for registering a new teacher/proctor."""

    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=100)
    role: str = Field(default="teacher")


class TeacherLoginRequest(BaseModel):
    """Payload for teacher/proctor authentication."""

    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=1)


class TeacherResponse(BaseModel):
    """Response model for public teacher/proctor profile."""

    id: str
    name: str
    email: str
    role: str
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class TokenResponse(BaseModel):
    """Authentication token response payload."""

    access_token: str
    token_type: str = "bearer"
