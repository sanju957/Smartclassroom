"""Authentication Routes for Teacher / Proctor Accounts."""

import logging
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    create_access_token,
    get_current_teacher,
    hash_password,
    verify_password,
)
from app.database.connection import db_manager
from app.models.teacher import Teacher
from app.schemas.teacher import (
    TeacherLoginRequest,
    TeacherRegisterRequest,
    TeacherResponse,
    TokenResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TeacherResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new teacher or proctor",
)
async def register_teacher(payload: TeacherRegisterRequest):
    """Register a new teacher account with email and hashed password."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    normalized_email = payload.email.strip().lower()

    # Check for existing email registration
    existing_user = await db["teachers"].find_one({"email": normalized_email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A teacher with this email is already registered",
        )

    # Securely hash password
    hashed_pwd = hash_password(payload.password)

    # Instantiate teacher model
    new_teacher = Teacher(
        name=payload.name.strip(),
        email=normalized_email,
        password_hash=hashed_pwd,
        role=payload.role or "teacher",
    )

    insert_result = await db["teachers"].insert_one(new_teacher.to_mongo(exclude_none=True))
    new_teacher.id = str(insert_result.inserted_id)

    logger.info("Registered teacher: %s (ID: %s)", new_teacher.email, new_teacher.id)

    return TeacherResponse(
        id=str(new_teacher.id),
        name=new_teacher.name,
        email=new_teacher.email,
        role=new_teacher.role,
        created_at=new_teacher.created_at,
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate teacher and obtain JWT access token",
)
async def login_teacher(payload: TeacherLoginRequest):
    """Authenticate teacher credentials and issue JWT bearer token."""
    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    normalized_email = payload.email.strip().lower()

    # Find teacher by email
    teacher_doc = await db["teachers"].find_one({"email": normalized_email})
    if not teacher_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Verify password against stored hash
    if not verify_password(payload.password, teacher_doc["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Generate JWT token
    token_data = {
        "sub": str(teacher_doc["_id"]),
        "email": teacher_doc["email"],
        "role": teacher_doc.get("role", "teacher"),
    }
    access_token = create_access_token(data=token_data)

    logger.info("Teacher logged in: %s", teacher_doc["email"])

    return TokenResponse(access_token=access_token, token_type="bearer")


@router.get(
    "/me",
    response_model=TeacherResponse,
    status_code=status.HTTP_200_OK,
    summary="Get current authenticated teacher profile",
)
async def get_current_teacher_profile(
    current_teacher: TeacherResponse = Depends(get_current_teacher),
):
    """Return profile details for the currently authenticated teacher."""
    return current_teacher
