"""Base MongoDB Model and ObjectId helper for Pydantic."""

from typing import Annotated, Any, Optional
from bson import ObjectId
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field


def validate_object_id(v: Any) -> str:
    """Validate and convert MongoDB ObjectId or string representation."""
    if isinstance(v, ObjectId):
        return str(v)
    if isinstance(v, str):
        if ObjectId.is_valid(v):
            return v
        raise ValueError(f"Invalid ObjectId string: {v}")
    raise ValueError(f"Invalid type for ObjectId: {type(v)}")


# Reusable Pydantic field type for MongoDB ObjectId strings
PyObjectId = Annotated[str, BeforeValidator(validate_object_id)]


class MongoBaseModel(BaseModel):
    """Base model with MongoDB _id alias and dictionary serialization helpers."""

    id: Optional[PyObjectId] = Field(default=None, alias="_id")

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
    )

    def to_mongo(self, exclude_none: bool = False) -> dict:
        """Convert model to MongoDB-ready dictionary with BSON ObjectId."""
        data = self.model_dump(by_alias=True, exclude_none=exclude_none)
        if "_id" in data and data["_id"] is not None:
            data["_id"] = ObjectId(data["_id"])
        return data

    @classmethod
    def from_mongo(cls, data: dict):
        """Construct model instance directly from MongoDB document dict."""
        if not data:
            return None
        return cls(**data)

