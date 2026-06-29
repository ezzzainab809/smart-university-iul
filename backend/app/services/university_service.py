from dataclasses import dataclass, field
from datetime import date, datetime

from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload, lazyload, selectinload

from app.core.exceptions import ForbiddenError, NotFoundError
from app.models.announcement import Announcement
from app.models.campus_location import CampusLocation
from app.models.course import Course, Prerequisite
from app.models.course_offered_season import CourseOfferedSeason
from app.models.course_section import CourseSection
from app.models.dean import Dean
from app.models.semester import Semester
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.exam import Exam
from app.models.faq import FAQ
from app.models.financial import TuitionFee
from app.models.professor import Professor
from app.models.schedule import Schedule
from app.models.student import Student
from app.models.user import User


# --- Departments ---


async def get_all_departments(db: AsyncSession) -> list[Department]:
    result = await db.execute(select(Department))
    return list(result.unique().scalars().all())


async def get_department(db: AsyncSession, department_id: int) -> Department:
    result = await db.execute(select(Department).where(Department.id == department_id))
    dept = result.unique().scalar_one_or_none()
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


# CourseRead (list) only serializes Course columns + prerequisite rows. Skip the
# instructor and the nested prerequisite courses entirely.
_COURSE_LIST_OPTIONS = (
    lazyload(Course.instructor),
    selectinload(Course.prerequisites).options(
        lazyload(Prerequisite.course),
        lazyload(Prerequisite.prerequisite_course),
    ),
)

# Course detail also feeds the chat get_course_details tool, which reads the
# instructor name and prerequisite codes. instructor is a joined many-to-one
# (cheap now that the professor<->courses cycle is broken); load the
# prerequisite list (each row's prerequisite_course is joined by default).
_COURSE_DETAIL_OPTIONS = (selectinload(Course.prerequisites),)


async def get_all_courses(
    db: AsyncSession,
    department_id: int | None = None,
    semester: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[Course]:
    query = select(Course).where(Course.is_active == True).options(*_COURSE_LIST_OPTIONS)
    if department_id:
        query = query.where(Course.department_id == department_id)
    if semester:
        # Accept either a season ("Fall") or a full semester name ("Fall 2026")
        # by extracting the first word and matching the offered season.
        season = semester.strip().split()[0] if semester.strip() else ""
        if season in ("Fall", "Spring", "Summer", "Winter"):
            query = query.where(
                Course.offered_seasons.any(CourseOfferedSeason.season == season)
            )
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def get_course(db: AsyncSession, course_id: int) -> Course:
    result = await db.execute(
        select(Course).where(Course.id == course_id).options(*_COURSE_DETAIL_OPTIONS)
    )
    course = result.unique().scalar_one_or_none()
    if not course:
        raise NotFoundError("Course not found")
    return course


async def create_course(db: AsyncSession, data: dict) -> Course:
    seasons = data.pop("offered_seasons", None) or []
    course = Course(**data)
    db.add(course)
    await db.flush()
    for season in seasons:
        db.add(CourseOfferedSeason(course_id=course.id, season=season))
    await db.commit()
    await db.refresh(course)
    return course


async def update_course(db: AsyncSession, course_id: int, data: dict) -> Course:
    course = await get_course(db, course_id)
    seasons = data.pop("offered_seasons", None)
    for key, value in data.items():
        if value is not None:
            setattr(course, key, value)
    if seasons is not None:
        # Replace the full set of offered seasons. cascade="all, delete-orphan"
        # on the relationship handles row deletion.
        course.offered_seasons.clear()
        for season in seasons:
            course.offered_seasons.append(CourseOfferedSeason(season=season))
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
    # ScheduleRead needs course code/name, so eager-load Schedule.course via a
    # separate query (selectin) instead of lazy-loading it during serialization
    # (which fails outside the async context). Course's own prerequisite graph
    # stays lazy="select", so this does not cascade.
    query = select(Schedule).options(selectinload(Schedule.course))
    if course_id:
        query = query.where(
            Schedule.section.has(CourseSection.course_id == course_id)
        )
    if semester:
        query = query.where(
            Schedule.section.has(CourseSection.semester.has(Semester.name == semester))
        )
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def get_schedule(db: AsyncSession, schedule_id: int) -> Schedule:
    result = await db.execute(
        select(Schedule)
        .where(Schedule.id == schedule_id)
        .options(lazyload(Schedule.course))
    )
    schedule = result.unique().scalar_one_or_none()
    if not schedule:
        raise NotFoundError("Schedule not found")
    return schedule


async def _resolve_section(
    db: AsyncSession,
    section_id: int | None,
    course_id: int | None,
    semester: str | None,
) -> CourseSection | None:
    """During the Step 3b bridge window, callers may supply either section_id
    or (course_id, semester). Return the matching CourseSection or None."""
    if section_id is not None:
        result = await db.execute(
            select(CourseSection).where(CourseSection.id == section_id)
        )
        return result.unique().scalars().first()
    if course_id is not None and semester:
        result = await db.execute(
            select(CourseSection)
            .join(Semester, Semester.id == CourseSection.semester_id)
            .where(CourseSection.course_id == course_id)
            .where(Semester.name == semester)
        )
        return result.unique().scalars().first()
    return None


async def create_schedule(db: AsyncSession, data: dict) -> Schedule:
    # Accept either section_id directly or (course_id, semester) pair; drop
    # the legacy fields after resolution since the Schedule model no longer
    # has them as columns.
    section = await _resolve_section(
        db,
        section_id=data.get("section_id"),
        course_id=data.pop("course_id", None),
        semester=data.pop("semester", None),
    )
    if section is None:
        raise NotFoundError(
            "Could not find a course_section for the given section_id or "
            "(course_id, semester) pair."
        )
    data["section_id"] = section.id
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
        query = query.where(
            Exam.section.has(CourseSection.course_id == course_id)
        )
    if semester:
        query = query.where(
            Exam.section.has(CourseSection.semester.has(Semester.name == semester))
        )
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def create_exam(db: AsyncSession, data: dict) -> Exam:
    section = await _resolve_section(
        db,
        section_id=data.get("section_id"),
        course_id=data.pop("course_id", None),
        semester=data.pop("semester", None),
    )
    if section is None:
        raise NotFoundError(
            "Could not find a course_section for the given section_id or "
            "(course_id, semester) pair."
        )
    data["section_id"] = section.id
    exam = Exam(**data)
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    return exam


async def delete_exam(db: AsyncSession, exam_id: int) -> None:
    await db.execute(delete(Exam).where(Exam.id == exam_id))
    await db.commit()


# --- Announcements ---


@dataclass
class AnnouncementScope:
    """Identity context used for announcement authorization + visibility.

    Build via :func:`build_announcement_scope_for_user` (HTTP requests) or
    :func:`build_announcement_scope_for_student` (chat agent context).
    """

    role: str
    user_id: int
    faculty_ids: list[int] = field(default_factory=list)
    department_ids: list[int] = field(default_factory=list)
    course_ids: list[int] = field(default_factory=list)
    year: int | None = None

    @property
    def is_admin(self) -> bool:
        return self.role == "admin"


def _fill_student_scope(student: Student, scope: AnnouncementScope) -> None:
    if student.department_id:
        scope.department_ids = [student.department_id]
    if student.department and student.department.faculty_id:
        scope.faculty_ids = [student.department.faculty_id]
    scope.course_ids = [
        e.course_id for e in (student.enrollments or []) if e.course_id is not None
    ]
    scope.year = max(1, min(7, date.today().year - student.enrollment_year + 1))


async def _fill_professor_scope(
    db: AsyncSession, prof: Professor, scope: AnnouncementScope
) -> None:
    if prof.department_id:
        scope.department_ids = [prof.department_id]
    if prof.department and prof.department.faculty_id:
        scope.faculty_ids = [prof.department.faculty_id]
    # courses_teaching is lazy now; query the ids directly (avoids async lazy-load).
    result = await db.execute(
        select(Course.id).where(Course.instructor_id == prof.id)
    )
    scope.course_ids = list(result.scalars().all())


def _fill_department_head_scope(dh: DepartmentHead, scope: AnnouncementScope) -> None:
    if dh.department_id:
        scope.department_ids = [dh.department_id]
    if dh.department and dh.department.faculty_id:
        scope.faculty_ids = [dh.department.faculty_id]


def _fill_dean_scope(dean: Dean, scope: AnnouncementScope) -> None:
    if dean.faculty_id:
        scope.faculty_ids = [dean.faculty_id]


async def build_announcement_scope_for_user(
    db: AsyncSession, user: User, active_role: str
) -> AnnouncementScope:
    """Build a scope from an authenticated user + their active role."""
    scope = AnnouncementScope(role=active_role, user_id=user.id)

    if active_role == "admin":
        return scope

    if active_role == "student" and user.student_profile is not None:
        _fill_student_scope(user.student_profile, scope)
        return scope

    fm = user.faculty_member
    if fm is None:
        return scope

    if active_role == "professor" and fm.professor_profile is not None:
        await _fill_professor_scope(db, fm.professor_profile, scope)
    elif active_role == "department_head" and fm.department_head_profile is not None:
        _fill_department_head_scope(fm.department_head_profile, scope)
    elif active_role == "dean" and fm.dean_profile is not None:
        _fill_dean_scope(fm.dean_profile, scope)

    return scope


async def build_announcement_scope_for_student(
    db: AsyncSession, student_id: int
) -> AnnouncementScope:
    """Build a student scope when only the student_id is available
    (e.g. the chat agent's function executor)."""
    result = await db.execute(select(Student).where(Student.id == student_id))
    student = result.unique().scalar_one_or_none()
    if student is None:
        # Student vanished — degrade to a scope that sees only globals.
        return AnnouncementScope(role="student", user_id=0)
    scope = AnnouncementScope(role="student", user_id=student.user_id)
    _fill_student_scope(student, scope)
    return scope


def _authorize_announcement_create(
    scope: AnnouncementScope, data: dict
) -> dict:
    """Validate (and tighten) targeting against the author's scope. Returns
    the data dict with required fields auto-filled. Raises ForbiddenError if
    the author can't post this announcement."""
    if scope.is_admin:
        return data

    if scope.role == "dean":
        if not scope.faculty_ids:
            raise ForbiddenError("Dean profile is missing a faculty assignment")
        requested = data.get("faculty_id")
        if requested is None:
            data["faculty_id"] = scope.faculty_ids[0]
        elif requested not in scope.faculty_ids:
            raise ForbiddenError("Dean may only target their own faculty")
        return data

    if scope.role == "department_head":
        if not scope.department_ids:
            raise ForbiddenError("Department head profile is missing a department")
        requested_dept = data.get("department_id")
        if requested_dept is None:
            data["department_id"] = scope.department_ids[0]
        elif requested_dept not in scope.department_ids:
            raise ForbiddenError(
                "Department head may only target their own department"
            )
        requested_faculty = data.get("faculty_id")
        if (
            requested_faculty is not None
            and requested_faculty not in scope.faculty_ids
        ):
            raise ForbiddenError(
                "Department head cannot target a different faculty"
            )
        return data

    if scope.role == "professor":
        if not scope.course_ids:
            raise ForbiddenError("Professor profile teaches no courses")
        course_id = data.get("course_id")
        if course_id is None:
            raise ForbiddenError(
                "Professor announcements must specify course_id"
            )
        if course_id not in scope.course_ids:
            raise ForbiddenError("You can only post to courses you teach")
        if not data.get("target_roles"):
            data["target_roles"] = ["student"]
        return data

    raise ForbiddenError(f"Role {scope.role!r} cannot create announcements")


def _announcement_visibility_filter(scope: AnnouncementScope):
    """Build a SQLAlchemy WHERE clause restricting announcements to those
    the caller is allowed to see. Returns ``None`` for admins (no filter)."""
    if scope.is_admin:
        return None

    # ARRAY contains: ``target_roles @> ARRAY['student']``. Using contains
    # lets Postgres infer the enum element type from the column instead of
    # tripping over the ``text = userrole`` operator.
    role_match = or_(
        func.cardinality(Announcement.target_roles) == 0,
        Announcement.target_roles.contains([scope.role]),
    )

    def _dim_match(column, values: list[int]):
        if not values:
            return column.is_(None)
        return or_(column.is_(None), column.in_(values))

    faculty_match = _dim_match(Announcement.faculty_id, scope.faculty_ids)
    department_match = _dim_match(Announcement.department_id, scope.department_ids)
    course_match = _dim_match(Announcement.course_id, scope.course_ids)

    if scope.year is not None:
        year_match = or_(
            Announcement.target_year.is_(None),
            Announcement.target_year == scope.year,
        )
    else:
        year_match = Announcement.target_year.is_(None)

    author_match = Announcement.created_by_user_id == scope.user_id

    return or_(
        author_match,
        and_(
            role_match, faculty_match, department_match, course_match, year_match
        ),
    )


async def get_announcements(
    db: AsyncSession,
    scope: AnnouncementScope,
    active_only: bool = True,
    skip: int = 0,
    limit: int = 50,
) -> list[Announcement]:
    """Return announcements visible to the caller described by ``scope``."""
    query = select(Announcement)
    if active_only:
        query = query.where(Announcement.is_active == True).where(
            (Announcement.expires_at == None)
            | (Announcement.expires_at > datetime.utcnow())
        )

    visibility = _announcement_visibility_filter(scope)
    if visibility is not None:
        query = query.where(visibility)

    query = query.order_by(Announcement.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def create_announcement(
    db: AsyncSession, data: dict, scope: AnnouncementScope
) -> Announcement:
    data = _authorize_announcement_create(scope, dict(data))
    data["created_by_user_id"] = scope.user_id
    ann = Announcement(**data)
    db.add(ann)
    await db.commit()
    await db.refresh(ann)
    return ann


async def update_announcement(
    db: AsyncSession,
    announcement_id: int,
    data: dict,
    scope: AnnouncementScope,
) -> Announcement:
    result = await db.execute(
        select(Announcement).where(Announcement.id == announcement_id)
    )
    ann = result.unique().scalar_one_or_none()
    if not ann:
        raise NotFoundError("Announcement not found")

    if not scope.is_admin and ann.created_by_user_id != scope.user_id:
        raise ForbiddenError(
            "Only the author or an admin can modify this announcement"
        )

    for key, value in data.items():
        if value is not None:
            setattr(ann, key, value)
    await db.commit()
    await db.refresh(ann)
    return ann


async def delete_announcement(
    db: AsyncSession, announcement_id: int, scope: AnnouncementScope
) -> None:
    result = await db.execute(
        select(Announcement).where(Announcement.id == announcement_id)
    )
    ann = result.unique().scalar_one_or_none()
    if not ann:
        raise NotFoundError("Announcement not found")
    if not scope.is_admin and ann.created_by_user_id != scope.user_id:
        raise ForbiddenError(
            "Only the author or an admin can delete this announcement"
        )
    await db.delete(ann)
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
    return list(result.unique().scalars().all())


async def create_faq(db: AsyncSession, data: dict) -> FAQ:
    faq = FAQ(**data)
    db.add(faq)
    await db.commit()
    await db.refresh(faq)
    return faq


async def update_faq(db: AsyncSession, faq_id: int, data: dict) -> FAQ:
    result = await db.execute(select(FAQ).where(FAQ.id == faq_id))
    faq = result.unique().scalar_one_or_none()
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
    return list(result.unique().scalars().all())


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
    loc = result.unique().scalar_one_or_none()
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
    q = (
        select(Course)
        .options(selectinload(Course.instructor))
        .where(
            Course.is_active == True,
            (Course.name.ilike(pattern))
            | (Course.code.ilike(pattern))
            | (Course.description.ilike(pattern)),
        )
    )
    if department_id:
        q = q.where(Course.department_id == department_id)
    q = q.limit(limit)
    result = await db.execute(q)
    return list(result.unique().scalars().all())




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
    return list(result.unique().scalars().all())




# --- Tuition Fees ---


async def get_tuition_fees(
    db: AsyncSession, department_id: int | None = None
) -> list[TuitionFee]:
    query = select(TuitionFee)
    if department_id:
        query = query.where(TuitionFee.department_id == department_id)
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def create_tuition_fee(db: AsyncSession, data: dict) -> TuitionFee:
    fee = TuitionFee(**data)
    db.add(fee)
    await db.commit()
    await db.refresh(fee)
    return fee
