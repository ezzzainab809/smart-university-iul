from pydantic import BaseModel


class CampusLocationCreate(BaseModel):
    name: str
    building: str | None = None
    floor: str | None = None
    room_number: str | None = None
    location_type: str
    description: str | None = None
    directions_text: str | None = None


class CampusLocationUpdate(BaseModel):
    name: str | None = None
    building: str | None = None
    floor: str | None = None
    room_number: str | None = None
    location_type: str | None = None
    description: str | None = None
    directions_text: str | None = None


class CampusLocationRead(BaseModel):
    id: int
    name: str
    building: str | None = None
    floor: str | None = None
    room_number: str | None = None
    location_type: str
    description: str | None = None
    directions_text: str | None = None

    model_config = {"from_attributes": True}
