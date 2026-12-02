"""Security and Authentication Utilities."""

from datetime import datetime, timedelta, timezone
import logging
from typing import Optional

import bcrypt
from bson import ObjectId
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt

from app.core.config import settings
from app.database.connection import db_manager
from app.schemas.teacher import TeacherResponse

logger = logging.getLogger(__name__)

# Bearer token extractor for FastAPI dependency injection
security_bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    """Hash plain text password with a secure bcrypt salt (truncated to 72 bytes max for bcrypt compatibility)."""
    salt = bcrypt.gensalt()
    # Truncate to 72 bytes to avoid bcrypt ValueError on long passphrases
    pwd_bytes = password.encode("utf-8")[:72]
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify plain text password against stored bcrypt hash."""
    try:
        pwd_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(
            pwd_bytes,
            hashed_password.encode("utf-8"),
        )
    except Exception as err:
        logger.error("Password verification error: %s", err)
        return False


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Generate signed JWT access token using configured secret key."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt


async def verify_teacher_token(token: Optional[str]) -> Optional[TeacherResponse]:
    """Verify raw JWT token string and return TeacherResponse if valid, None otherwise."""
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        teacher_id: str = payload.get("sub")
        if not teacher_id:
            return None
    except (jwt.PyJWTError, Exception) as err:
        logger.debug("Token validation failed: %s", err)
        return None

    db = db_manager.get_database()
    if db is None:
        logger.warning("Database unavailable during token verification")
        return None

    query_id = ObjectId(teacher_id) if ObjectId.is_valid(teacher_id) else teacher_id
    teacher_doc = await db["teachers"].find_one({"_id": query_id})
    if not teacher_doc:
        return None

    return TeacherResponse(
        id=str(teacher_doc["_id"]),
        name=teacher_doc["name"],
        email=teacher_doc["email"],
        role=teacher_doc.get("role", "teacher"),
        created_at=teacher_doc.get("created_at"),
    )


async def get_current_teacher(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
) -> TeacherResponse:
    """FastAPI dependency to authenticate and return the current teacher from the JWT token."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        teacher_id: str = payload.get("sub")
        if not teacher_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token payload: missing subject",
                headers={"WWW-Authenticate": "Bearer"},
            )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    db = db_manager.get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is unavailable",
        )

    # Lookup teacher in MongoDB by ObjectId or string ID
    query_id = ObjectId(teacher_id) if ObjectId.is_valid(teacher_id) else teacher_id
    teacher_doc = await db["teachers"].find_one({"_id": query_id})
    if not teacher_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Teacher account not found or has been deactivated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return TeacherResponse(
        id=str(teacher_doc["_id"]),
        name=teacher_doc["name"],
        email=teacher_doc["email"],
        role=teacher_doc.get("role", "teacher"),
        created_at=teacher_doc.get("created_at"),
    )
