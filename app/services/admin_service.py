from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.announcement import Announcement
from app.models.conversation import ConversationLog
from app.models.course import Course
from app.models.department import Department
from app.models.student import Student
from app.models.user import User


async def get_stats(db: AsyncSession) -> dict:
    students = await db.execute(select(func.count(Student.id)))
    courses = await db.execute(select(func.count(Course.id)))
    departments = await db.execute(select(func.count(Department.id)))
    conversations = await db.execute(
        select(func.count(func.distinct(ConversationLog.session_id)))
    )
    announcements = await db.execute(
        select(func.count(Announcement.id)).where(Announcement.is_active == True)
    )

    return {
        "total_students": students.scalar() or 0,
        "total_courses": courses.scalar() or 0,
        "total_departments": departments.scalar() or 0,
        "total_conversations": conversations.scalar() or 0,
        "active_announcements": announcements.scalar() or 0,
    }


async def get_all_users(
    db: AsyncSession, role: str | None = None, skip: int = 0, limit: int = 50
) -> list[User]:
    query = select(User)
    if role:
        query = query.where(User.role == role)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())
