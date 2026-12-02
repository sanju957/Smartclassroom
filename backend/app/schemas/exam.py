"""Pydantic Schemas for Examination Management."""

from datetime import datetime
from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel, ConfigDict, Field


class ExamQuestionSchema(BaseModel):
    """Full question representation stored in MongoDB and exposed to teachers."""

    question: str = Field(..., min_length=2)
    options: List[str] = Field(..., min_length=2, max_length=6)
    correct_index: int = Field(0, ge=0, le=5)
    explanation: str = ""


class StudentExamQuestionSchema(BaseModel):
    """Sanitized question returned to examinees without answer keys or explanations."""

    index: int
    question: str
    options: List[str]


class GenerateQuestionsRequest(BaseModel):
    """Payload for generating researched MCQs on a subject and difficulty level."""

    subject: str = Field(..., min_length=2, max_length=200)
    topic: Optional[str] = Field(default=None, max_length=200)
    num_questions: int = Field(default=10, ge=1, le=50)
    difficulty_level: str = Field(default="semester")


class ExamCreateRequest(BaseModel):
    """Payload for scheduling a new examination."""

    title: str = Field(..., min_length=2, max_length=200)
    duration: int = Field(..., gt=0, description="Duration in minutes")
    teacher_id: Optional[str] = None
    subject: Optional[str] = Field(default="General Computer Science", max_length=200)
    topic: Optional[str] = Field(default=None, max_length=200)
    num_questions: int = Field(default=10, ge=1, le=50)
    difficulty_level: str = Field(default="semester")
    questions: Optional[List[ExamQuestionSchema]] = None
    scheduled_start: Optional[datetime] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None


class ExamStatusUpdateRequest(BaseModel):
    """Payload for transitioning examination state."""

    status: str = Field(..., description="New exam status (e.g., scheduled, active, completed, cancelled)")


class ExamSubmissionRequest(BaseModel):
    """Payload for student examination answer submission."""

    student_id: Optional[str] = None
    student_name: Optional[str] = None
    usn: Optional[str] = None
    answers: Union[Dict[str, Any], List[Any]] = Field(default_factory=dict)


class ExamResponse(BaseModel):
    """Response model for examination details."""

    id: str
    title: str
    duration: int
    status: str
    teacher_id: str
    exam_code: Optional[str] = None
    subject: Optional[str] = None
    topic: Optional[str] = None
    num_questions: int = 10
    difficulty_level: str = "semester"
    question_count: int = 0
    scheduled_start: Optional[datetime] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
