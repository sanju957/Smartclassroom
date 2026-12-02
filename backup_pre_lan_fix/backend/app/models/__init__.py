"""Database Models Package."""

from app.models.base import MongoBaseModel, PyObjectId
from app.models.teacher import Teacher
from app.models.exam import Exam
from app.models.device import Device
from app.models.event import MonitoringEvent
from app.models.alert import Alert

__all__ = [
    "MongoBaseModel",
    "PyObjectId",
    "Teacher",
    "Exam",
    "Device",
    "MonitoringEvent",
    "Alert",
]
