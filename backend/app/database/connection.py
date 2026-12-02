"""Database Connection Manager using PyMongo AsyncMongoClient."""

import logging
from typing import Optional

import certifi
from pymongo import AsyncMongoClient
from pymongo.errors import PyMongoError, ServerSelectionTimeoutError

from app.core.config import settings

logger = logging.getLogger(__name__)


class DatabaseManager:
    """Manages asynchronous MongoDB client connections and lifecycle."""

    def __init__(self) -> None:
        self.client: Optional[AsyncMongoClient] = None
        self.db = None
        self.is_connected: bool = False

    async def connect(self, timeout_ms: int = 2000) -> bool:
        """Initialize the async MongoDB client and ping the server."""
        # Reuse existing connection if active and responsive
        if self.is_connected and self.client is not None:
            try:
                await self.client.admin.command("ping")
                return True
            except Exception:
                pass

        if self.client is not None:
            await self.close()

        try:
            logger.info("Connecting to MongoDB at: %s", settings.MONGODB_URL)
            client_kwargs = {"serverSelectionTimeoutMS": timeout_ms}
            if settings.MONGODB_URL.strip().startswith("mongodb+srv://"):
                client_kwargs["tlsCAFile"] = certifi.where()

            self.client = AsyncMongoClient(
                settings.MONGODB_URL,
                **client_kwargs,
            )
            self.db = self.client[settings.DATABASE_NAME]

            # Ping admin database to verify active connectivity
            await self.client.admin.command("ping")
            self.is_connected = True
            await self.ensure_indexes()
            logger.info("Successfully connected to MongoDB database: %s", settings.DATABASE_NAME)
            return True
        except ServerSelectionTimeoutError:
            self.is_connected = False
            self.client = None
            self.db = None
            logger.warning(
                "MongoDB server is not reachable at %s within %dms. Running in disconnected mode.",
                settings.MONGODB_URL,
                timeout_ms,
            )
            return False
        except PyMongoError as err:
            self.is_connected = False
            self.client = None
            self.db = None
            logger.error("MongoDB connection error: %s", err)
            return False

    async def ensure_indexes(self) -> None:
        """Create idempotent background indexes on core collections."""
        if self.db is None:
            return
        index_specs = [
            ("teachers", "email", {"unique": True, "background": True}),
            ("exams", "teacher_id", {"background": True}),
            ("exams", "exam_code", {"background": True}),
            ("devices", [("exam_id", 1), ("student_identifier", 1)], {"background": True}),
            ("events", [("exam_id", 1), ("timestamp", -1)], {"background": True}),
            ("alerts", [("exam_id", 1), ("timestamp", -1)], {"background": True}),
            ("exam_submissions", [("exam_id", 1), ("submitted_at", -1)], {"background": True}),
        ]
        for collection_name, keys, kwargs in index_specs:
            try:
                await self.db[collection_name].create_index(keys, **kwargs)
            except PyMongoError as err:
                logger.warning("Index creation notice on %s (%s): %s", collection_name, keys, err)

    async def close(self) -> None:
        """Close MongoDB connection pool cleanly."""
        if self.client:
            logger.info("Closing MongoDB connection pool.")
            await self.client.close()
            self.client = None
            self.db = None
            self.is_connected = False

    def get_database(self):
        """Return the active database instance, or None if disconnected."""
        if not self.is_connected:
            return None
        return self.db

    async def ping(self) -> bool:
        """Check if active connection can ping the MongoDB server."""
        if not self.client:
            return False
        try:
            await self.client.admin.command("ping")
            return True
        except Exception:
            return False


db_manager = DatabaseManager()


async def get_database():
    """Dependency helper to yield the active database."""
    return db_manager.get_database()
