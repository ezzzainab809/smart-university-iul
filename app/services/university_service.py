from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.announcement import Announcement
from app.models.campus_location import CampusLocation
from app.models.course import Course, Prerequisite
from app.models.department import Department
from app.models.exam import Exam
from app.models.faq import FAQ
from app.models.financial import TuitionFee
from app.models.schedule import Schedule


# --- Departments ---


async def get_all_departments(db: AsyncSession) -> list[Department]:
    result = await db.execute(select(Department))
    return list(result.scalars().all())


async def get_department(db: AsyncSession, department_id: int) -> Department:
    result = await db.execute(select(Department).where(Department.id == department_id))
    dept = result.scalar_one_or_none()
    if not dept:
        raise NotFoundError("Department not found")
    return dept


async def create_department(db: AsyncSession, data: dict) -> Department:
    dept = Department(**data)
    db.add(dept)
    await db.commit()
    await db.refresh(dept)
    return dept


async def update_department(
    db: AsyncSession, department_id: int, data: dict
) -> Department:
    dept = await get_department(db, department_id)
    for key, value in data.items():
        if value is not None:
            setattr(dept, key, value)
    await db.commit()
    await db.refresh(dept)
    return dept


async def delete_department(db: AsyncSession, department_id: int) -> None:
    await get_department(db, department_id)
    await db.execute(delete(Department).where(Department.id == department_id))
    await db.commit()


# --- Courses ---


async def get_all_courses(
    db: AsyncSession,
    department_id: int | None = None,
    semester: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[Course]:
    query = select(Course).where(Course.is_active == True)
    if department_id:
        query = query.where(Course.department_id == department_id)
    if semester:
        query = query.where(Course.semester_offered.ilike(f"%{semester}%"))
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


async def get_course(db: AsyncSession, course_id: int) -> Course:
    result = await db.execute(select(Course).where(Course.id == course_id))
    course = result.scalar_one_or_none()
    if not course:
        raise NotFoundError("Course not found")
    return course


async def create_course(db: AsyncSession, data: dict) -> Course:
    course = Course(**data)
    db.add(course)
    await db.commit()
    await db.refresh(course)
    return course


async def update_course(db: AsyncSession, course_id: int, data: dict) -> Course:
    course = await get_course(db, course_id)
    for key, value in data.items():
        if value is not None:
            setattr(course, key, value)
    await db.commit()
    await db.refresh(course)
    return course


async def delete_course(db: AsyncSession, course_id: int) -> None:
    await get_course(db, course_id)
    await db.execute(delete(Course).where(Course.id == course_id))
    await db.commit()


async def add_prerequisite(
    db: AsyncSession, course_id: int, prerequisite_course_id: int
) -> Prerequisite:
    prereq = Prerequisite(
        course_id=course_id, prerequisite_course_id=prerequisite_course_id
    )
    db.add(prereq)
    await db.commit()
    await db.refresh(prereq)
    return prereq


async def remove_prerequisite(db: AsyncSession, prerequisite_id: int) -> None:
    await db.execute(delete(Prerequisite).where(Prerequisite.id == prerequisite_id))
    await db.commit()


# --- Schedules ---


async def get_schedules(
    db: AsyncSession,
    course_id: int | None = None,
    semester: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[Schedule]:
    query = select(Schedule)
    if course_id:
        query = query.where(Schedule.course_id == course_id)
    if semester:
        query = query.where(Schedule.semester == semester)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


async def get_schedule(db: AsyncSession, schedule_id: int) -> Schedule:
    result = await db.execute(select(Schedule).where(Schedule.id == schedule_id))
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise NotFoundError("Schedule not found")
    return schedule


async def create_schedule(db: AsyncSession, data: dict) -> Schedule:
    schedule = Schedule(**data)
    db.add(schedule)
    await db.commit()
    await db.refresh(schedule)
    return schedule


async def update_schedule(db: AsyncSession, schedule_id: int, data: dict) -> Schedule:
    schedule = await get_schedule(db, schedule_id)
    for key, value in data.items():
        if value is not None:
            setattr(schedule, key, value)
    await db.commit()
    await db.refresh(schedule)
    return schedule


async def delete_schedule(db: AsyncSession, schedule_id: int) -> None:
    await get_schedule(db, schedule_id)
    await db.execute(delete(Schedule).where(Schedule.id == schedule_id))
    await db.commit()


# --- Exams ---


async def get_exams(
    db: AsyncSession,
    course_id: int | None = None,
    semester: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[Exam]:
    query = select(Exam)
    if course_id:
        query = query.where(Exam.course_id == course_id)
    if semester:
        query = query.where(Exam.semester == semester)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


async def create_exam(db: AsyncSession, data: dict) -> Exam:
    exam = Exam(**data)
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    return exam


async def delete_exam(db: AsyncSession, exam_id: int) -> None:
    await db.execute(delete(Exam).where(Exam.id == exam_id))
    await db.commit()


# --- Announcements ---


async def get_announcements(
    db: AsyncSession, active_only: bool = True, skip: int = 0, limit: int = 50
) -> list[Announcement]:
    query = select(Announcement)
    if active_only:
        query = query.where(Announcement.is_active == True).where(
            (Announcement.expires_at == None)
            | (Announcement.expires_at > datetime.utcnow())
        )
    query = query.order_by(Announcement.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


async def create_announcement(db: AsyncSession, data: dict) -> Announcement:
    ann = Announcement(**data)
    db.add(ann)
    await db.commit()
    await db.refresh(ann)
    return ann


async def update_announcement(
    db: AsyncSession, announcement_id: int, data: dict
) -> Announcement:
    result = await db.execute(
        select(Announcement).where(Announcement.id == announcement_id)
    )
    ann = result.scalar_one_or_none()
    if not ann:
        raise NotFoundError("Announcement not found")
    for key, value in data.items():
        if value is not None:
            setattr(ann, key, value)
    await db.commit()
    await db.refresh(ann)
    return ann


async def delete_announcement(db: AsyncSession, announcement_id: int) -> None:
    await db.execute(delete(Announcement).where(Announcement.id == announcement_id))
    await db.commit()


# --- FAQs ---


async def get_faqs(
    db: AsyncSession,
    category: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[FAQ]:
    query = select(FAQ).where(FAQ.is_active == True)
    if category:
        query = query.where(FAQ.category == category)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


async def create_faq(db: AsyncSession, data: dict) -> FAQ:
    faq = FAQ(**data)
    db.add(faq)
    await db.commit()
    await db.refresh(faq)
    return faq


async def update_faq(db: AsyncSession, faq_id: int, data: dict) -> FAQ:
    result = await db.execute(select(FAQ).where(FAQ.id == faq_id))
    faq = result.scalar_one_or_none()
    if not faq:
        raise NotFoundError("FAQ not found")
    for key, value in data.items():
        if value is not None:
            setattr(faq, key, value)
    await db.commit()
    await db.refresh(faq)
    return faq


async def delete_faq(db: AsyncSession, faq_id: int) -> None:
    await db.execute(delete(FAQ).where(FAQ.id == faq_id))
    await db.commit()


# --- Campus Locations ---


async def get_campus_locations(
    db: AsyncSession,
    location_type: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[CampusLocation]:
    query = select(CampusLocation)
    if location_type:
        query = query.where(CampusLocation.location_type == location_type)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


async def create_campus_location(db: AsyncSession, data: dict) -> CampusLocation:
    loc = CampusLocation(**data)
    db.add(loc)
    await db.commit()
    await db.refresh(loc)
    return loc


async def update_campus_location(
    db: AsyncSession, location_id: int, data: dict
) -> CampusLocation:
    result = await db.execute(
        select(CampusLocation).where(CampusLocation.id == location_id)
    )
    loc = result.scalar_one_or_none()
    if not loc:
        raise NotFoundError("Campus location not found")
    for key, value in data.items():
        if value is not None:
            setattr(loc, key, value)
    await db.commit()
    await db.refresh(loc)
    return loc


async def delete_campus_location(db: AsyncSession, location_id: int) -> None:
    await db.execute(delete(CampusLocation).where(CampusLocation.id == location_id))
    await db.commit()


# --- Search Helpers ---


async def search_courses(
    db: AsyncSession, query: str, department_id: int | None = None, limit: int = 20
) -> list[Course]:
    pattern = f"%{query}%"
    q = select(Course).where(
        Course.is_active == True,
        (Course.name.ilike(pattern))
        | (Course.code.ilike(pattern))
        | (Course.description.ilike(pattern)),
    )
    if department_id:
        q = q.where(Course.department_id == department_id)
    q = q.limit(limit)
    result = await db.execute(q)
    return list(result.scalars().all())


async def search_faqs(db: AsyncSession, query: str, limit: int = 10) -> list[FAQ]:
    pattern = f"%{query}%"
    q = (
        select(FAQ)
        .where(
            FAQ.is_active == True,
            (FAQ.question.ilike(pattern)) | (FAQ.answer.ilike(pattern)),
        )
        .limit(limit)
    )
    result = await db.execute(q)
    return list(result.scalars().all())


# --- Tuition Fees ---


async def get_tuition_fees(
    db: AsyncSession, department_id: int | None = None
) -> list[TuitionFee]:
    query = select(TuitionFee)
    if department_id:
        query = query.where(TuitionFee.department_id == department_id)
    result = await db.execute(query)
    return list(result.scalars().all())


async def create_tuition_fee(db: AsyncSession, data: dict) -> TuitionFee:
    fee = TuitionFee(**data)
    db.add(fee)
    await db.commit()
    await db.refresh(fee)
    return fee
