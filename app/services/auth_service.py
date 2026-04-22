from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.exceptions import BadRequestError, NotFoundError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.student import Student
from app.models.user import User
from app.schemas.auth import RegisterRequest


async def authenticate_user(
    db: AsyncSession, email: str, password: str
) -> User:
    result = await db.execute(select(User).where(User.email == email))
    user = result.unique().scalar_one_or_none()
    if not user or not verify_password(password, user.hashed_password):
        raise UnauthorizedError(detail="Incorrect email or password")
    if not user.is_active:
        raise UnauthorizedError(detail="Account is deactivated")
    return user


async def authenticate_rfid(db: AsyncSession, rfid_tag: str) -> User:
    result = await db.execute(select(User).where(User.rfid_tag == rfid_tag))
    user = result.unique().scalar_one_or_none()
    if not user:
        raise NotFoundError(detail="No user found with this RFID tag")
    if not user.is_active:
        raise UnauthorizedError(detail="Account is deactivated")
    return user


async def register_user(db: AsyncSession, data: RegisterRequest) -> User:
    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.unique().scalar_one_or_none():
        raise BadRequestError(detail="Email already registered")

    if data.rfid_tag:
        existing_rfid = await db.execute(select(User).where(User.rfid_tag == data.rfid_tag))
        if existing_rfid.unique().scalar_one_or_none():
            raise BadRequestError(detail="RFID tag already in use")

    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        role=data.role,
        rfid_tag=data.rfid_tag,
    )
    db.add(user)
    await db.flush()

    if data.role == "student" and data.student_number:
        if data.department_id is not None:
            from app.models.department import Department
            dept = await db.get(Department, data.department_id)
            if not dept:
                raise BadRequestError(detail=f"Department with id {data.department_id} does not exist")
        student = Student(
            user_id=user.id,
            student_number=data.student_number,
            first_name=data.first_name or "",
            last_name=data.last_name or "",
            department_id=data.department_id,
            enrollment_year=2025,
        )
        db.add(student)

    await db.commit()
    await db.refresh(user)
    return user


def create_token_for_user(user: User, is_rfid: bool = False) -> str:
    expires = timedelta(
        minutes=settings.RFID_TOKEN_EXPIRE_MINUTES
        if is_rfid
        else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    return create_access_token(
        data={"sub": str(user.id), "role": user.role},
        expires_delta=expires,
    )
