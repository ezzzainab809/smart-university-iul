from typing import Optional

from pydantic import BaseModel, EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    role: str = "student"
    first_name: str | None = None
    last_name: str | None = None
    student_number: str | None = None
    department_id: int | None = None
    rfid_tag: str | None = None


class RFIDAuthRequest(BaseModel):
    rfid_tag: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str


class UserResponse(BaseModel):
    id: int
    email: str
    role: str
    is_active: bool
    rfid_tag: Optional[str] = None

    model_config = {"from_attributes": True}
