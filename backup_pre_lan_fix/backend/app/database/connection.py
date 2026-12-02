"""Database Connection Manager using PyMongo AsyncMongoClient."""

import logging
from typing import Optional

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
            self.client = AsyncMongoClient(
                settings.MONGODB_URL,
                serverSelectionTimeoutMS=timeout_ms,
            )
            self.db = self.client[settings.DATABASE_NAME]

            # Ping admin database to verify active connectivity
            await self.client.admin.command("ping")
            self.is_connected = True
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
