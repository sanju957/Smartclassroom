"""Main FastAPI Application Entrypoint."""

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.errors import register_error_handlers
from app.database.connection import db_manager
from app.routes.auth import router as auth_router
from app.routes.exams import api_router as api_exams_router, router as exams_router
from app.routes.devices import router as devices_router
from app.routes.events import router as events_router
from app.routes.alerts import router as alerts_router
from app.websocket.router import router as ws_router

# Configure root logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("app.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan context manager for startup and shutdown events."""
    logger.info("Initializing %s...", settings.PROJECT_NAME)
    # Attempt asynchronous database connection
    await db_manager.connect(timeout_ms=2000)
    yield
    # Graceful shutdown: close database client connection pool
    logger.info("Shutting down %s...", settings.PROJECT_NAME)
    await db_manager.close()


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend service providing REST and WebSocket monitoring endpoints.",
    version="0.1.0",
    lifespan=lifespan,
)

# Configure CORS Middleware using environment configuration, Vercel preview/prod regex, and LAN IP pattern regex
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_origin_regex=r"^(https://.*\.vercel\.app|https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(auth_router)
app.include_router(exams_router)
app.include_router(api_exams_router)
app.include_router(devices_router)
app.include_router(events_router)
app.include_router(alerts_router)
app.include_router(ws_router)

# Register RFC 7807 Problem Details exception handlers
register_error_handlers(app)


@app.get("/")
async def root():
    """Health check and configuration status endpoint."""
    return {
        "message": f"{settings.PROJECT_NAME} Backend Active",
        "environment": settings.ENVIRONMENT,
        "database": {
            "name": settings.DATABASE_NAME,
            "connected": db_manager.is_connected,
        },
    }


@app.get("/health")
async def health_check():
    """Lightweight health check endpoint for cloud deployment readiness."""
    return {"status": "ok", "service": "examguard-backend"}
