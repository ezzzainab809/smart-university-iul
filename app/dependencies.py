from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, NotFoundError, UnauthorizedError
from app.core.security import decode_access_token
from app.database import get_db
from app.models.department_head import DepartmentHead
from app.models.dean import Dean
from app.models.enums import UserRole
from app.models.professor import Professor
from app.models.student import Student
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    payload = decode_access_token(token)
    user_id = payload.get("sub")
    if user_id is None:
        raise UnauthorizedError(detail="Invalid token payload")

    result = await db.execute(select(User).where(User.id == int(user_id)))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise UnauthorizedError(detail="User not found or inactive")
    return user


async def get_current_student(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Student:
    if user.role != UserRole.STUDENT.value:
        raise ForbiddenError(detail="Student access required")
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.scalar_one_or_none()
    if not student:
        raise UnauthorizedError(detail="Student profile not found")
    return student


async def get_current_professor(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Professor:
    """Requires professor role. Returns professor profile."""
    if user.role != UserRole.PROFESSOR.value:
        raise ForbiddenError(detail="Professor access required")
    result = await db.execute(select(Professor).where(Professor.user_id == user.id))
    professor = result.scalar_one_or_none()
    if not professor:
        raise NotFoundError("Professor profile not found")
    return professor


async def get_current_department_head(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DepartmentHead:
    """Requires department_head role. Returns department head profile."""
    if user.role != UserRole.DEPARTMENT_HEAD.value:
        raise ForbiddenError(detail="Department head access required")
    result = await db.execute(
        select(DepartmentHead).where(DepartmentHead.user_id == user.id)
    )
    dept_head = result.scalar_one_or_none()
    if not dept_head:
        raise NotFoundError("Department head profile not found")
    return dept_head


async def get_current_dean(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dean:
    """Requires dean role. Returns dean profile."""
    if user.role != UserRole.DEAN.value:
        raise ForbiddenError(detail="Dean access required")
    result = await db.execute(select(Dean).where(Dean.user_id == user.id))
    dean = result.scalar_one_or_none()
    if not dean:
        raise NotFoundError("Dean profile not found")
    return dean


async def require_admin(
    user: User = Depends(get_current_user),
) -> User:
    if user.role != UserRole.ADMIN.value:
        raise ForbiddenError(detail="Admin access required")
    return user
