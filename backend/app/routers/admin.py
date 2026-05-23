from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.models.dean import Dean
from app.models.faculty import Faculty
from app.models.professor import Professor
from app.models.student import Student
from app.models.user import User
from app.schemas.admin import (
    AdminDeanCreate,
    AdminDeanRead,
    AdminDeanUpdate,
    AdminProfessorCreate,
    AdminProfessorRead,
    AdminProfessorUpdate,
    AdminStatsResponse,
    AdminStudentCreate,
    AdminStudentUpdate,
    FacultyRead,
    PromoteToDeanPayload,
)
from app.schemas.auth import UserResponse
from app.schemas.registration import (
    CheckConflictsRequest,
    CourseSectionAdminRead,
    CourseSectionCreate,
    CourseSectionUpdate,
    OpenSemesterResponse,
    ScheduleEntryRead,
    SectionConflictItem,
    SectionWithSchedulesRead,
    SectionWithSchedulesUpdate,
    SemesterAdminRead,
    SemesterCreate,
    SemesterUpdate,
)
from app.schemas.student import StudentRead
from app.services import admin_service, registration_service


def _to_dean_read(dean: Dean) -> AdminDeanRead:
    fm = dean.faculty_member
    user = fm.user if fm else None
    faculty = dean.faculty
    return AdminDeanRead(
        id=dean.id,
        user_id=dean.user_id,
        employee_id=dean.employee_id,
        first_name=dean.first_name,
        last_name=dean.last_name,
        faculty_id=dean.faculty_id,
        faculty_name=faculty.name if faculty else None,
        faculty_code=faculty.code if faculty else None,
        title=dean.title,
        appointment_date=dean.appointment_date,
        term_start=dean.term_start,
        term_end=dean.term_end,
        office_location=dean.office_location,
        office_hours=dean.office_hours,
        phone_number=dean.phone_number,
        contact_email=dean.contact_email,
        bio=dean.bio,
        email=user.email if user else "",
        is_active=user.is_active if user else True,
    )


def _to_faculty_read(faculty: Faculty) -> FacultyRead:
    return FacultyRead(
        id=faculty.id,
        name=faculty.name,
        code=faculty.code,
        description=faculty.description,
        established_year=faculty.established_year,
    )


def _to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        roles=user.get_roles(),
        is_active=user.is_active,
        is_admin=user.is_admin,
        rfid_tag=user.rfid_tag,
        created_at=user.created_at,
    )

router = APIRouter(prefix="/api/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


def _to_professor_read(professor: Professor) -> AdminProfessorRead:
    user = professor.user
    fm = professor.faculty_member
    # Compute roles inline from the relationships eager-loaded by the
    # admin_service query. ``user.get_roles()`` would do the same but it
    # navigates ``user.faculty_member`` back through the User row, which is
    # extra lazy-load surface area we don't need here.
    roles = ["professor"]
    if user and user.is_admin:
        roles.append("admin")
    if fm and fm.dean_profile is not None:
        roles.append("dean")
    if fm and fm.department_head_profile is not None:
        roles.append("department_head")
    return AdminProfessorRead(
        id=professor.id,
        user_id=professor.user_id,
        employee_id=professor.employee_id,
        first_name=professor.first_name,
        last_name=professor.last_name,
        department_id=professor.department_id,
        department_name=professor.department.name if professor.department else None,
        title=(
            professor.title.value
            if hasattr(professor.title, "value")
            else professor.title
        ),
        specialization=professor.specialization,
        hire_date=professor.hire_date,
        office_location=professor.office_location,
        office_hours=professor.office_hours,
        phone_number=professor.phone_number,
        contact_email=professor.contact_email,
        bio=professor.bio,
        email=user.email if user else "",
        is_active=user.is_active if user else True,
        is_teaching=professor.is_active,
        roles=roles,
    )


def _to_student_read(student: Student) -> StudentRead:
    return StudentRead(
        id=student.id,
        user_id=student.user_id,
        student_number=student.student_number,
        first_name=student.first_name,
        last_name=student.last_name,
        department_id=student.department_id,
        department_name=student.department.name if student.department else None,
        degree_plan_id=student.degree_plan_id,
        enrollment_year=student.enrollment_year,
        academic_status=student.academic_status,
        phone_number=student.phone_number,
        date_of_birth=student.date_of_birth,
        expected_graduation_year=student.expected_graduation_year,
        gender=student.gender,
    )


@router.get("/stats", response_model=AdminStatsResponse)
async def get_stats(db: AsyncSession = Depends(get_db)):
    return await admin_service.get_stats(db)


@router.get("/users", response_model=list[UserResponse])
async def list_users(
    role: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    users = await admin_service.get_all_users(db, role, skip, limit)
    return [_to_user_response(u) for u in users]


@router.get("/students", response_model=list[StudentRead])
async def admin_list_students(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    students = await admin_service.list_students(db, skip, limit)
    return [_to_student_read(s) for s in students]


@router.post(
    "/students", response_model=StudentRead, status_code=status.HTTP_201_CREATED
)
async def admin_create_student(
    data: AdminStudentCreate, db: AsyncSession = Depends(get_db)
):
    student = await admin_service.create_student(db, data)
    return _to_student_read(student)


@router.get("/students/{student_id}", response_model=StudentRead)
async def admin_get_student(student_id: int, db: AsyncSession = Depends(get_db)):
    student = await admin_service.get_student_by_id(db, student_id)
    return _to_student_read(student)


@router.patch("/students/{student_id}", response_model=StudentRead)
async def admin_update_student(
    student_id: int,
    data: AdminStudentUpdate,
    db: AsyncSession = Depends(get_db),
):
    student = await admin_service.update_student(db, student_id, data)
    return _to_student_read(student)


@router.get("/professors", response_model=list[AdminProfessorRead])
async def admin_list_professors(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    professors = await admin_service.list_professors(db, skip, limit)
    return [_to_professor_read(p) for p in professors]


@router.post(
    "/professors",
    response_model=AdminProfessorRead,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_professor(
    data: AdminProfessorCreate, db: AsyncSession = Depends(get_db)
):
    professor = await admin_service.create_professor(db, data)
    return _to_professor_read(professor)


@router.get("/professors/{professor_id}", response_model=AdminProfessorRead)
async def admin_get_professor(
    professor_id: int, db: AsyncSession = Depends(get_db)
):
    professor = await admin_service.get_professor_by_id(db, professor_id)
    return _to_professor_read(professor)


@router.patch("/professors/{professor_id}", response_model=AdminProfessorRead)
async def admin_update_professor(
    professor_id: int,
    data: AdminProfessorUpdate,
    db: AsyncSession = Depends(get_db),
):
    professor = await admin_service.update_professor(db, professor_id, data)
    return _to_professor_read(professor)


@router.delete("/professors/{professor_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_professor(
    professor_id: int, db: AsyncSession = Depends(get_db)
):
    await admin_service.delete_professor(db, professor_id)


@router.post(
    "/professors/{professor_id}/promote-to-dean",
    response_model=AdminDeanRead,
    status_code=status.HTTP_201_CREATED,
)
async def admin_promote_to_dean(
    professor_id: int,
    data: PromoteToDeanPayload,
    db: AsyncSession = Depends(get_db),
):
    dean = await admin_service.promote_professor_to_dean(db, professor_id, data)
    # Re-fetch with relationships eager-loaded so the response builder doesn't
    # trip on a lazy load.
    dean = await admin_service.get_dean_by_id(db, dean.id)
    return _to_dean_read(dean)


# ─── Faculties (reference data for the dean form) ────────────────────────────


@router.get("/faculties", response_model=list[FacultyRead])
async def admin_list_faculties(db: AsyncSession = Depends(get_db)):
    faculties = await admin_service.list_faculties(db)
    return [_to_faculty_read(f) for f in faculties]


# ─── Deans CRUD ──────────────────────────────────────────────────────────────


@router.get("/deans", response_model=list[AdminDeanRead])
async def admin_list_deans(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    deans = await admin_service.list_deans(db, skip, limit)
    return [_to_dean_read(d) for d in deans]


@router.post(
    "/deans",
    response_model=AdminDeanRead,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_dean(
    data: AdminDeanCreate, db: AsyncSession = Depends(get_db)
):
    dean = await admin_service.create_dean(db, data)
    return _to_dean_read(dean)


@router.get("/deans/{dean_id}", response_model=AdminDeanRead)
async def admin_get_dean(dean_id: int, db: AsyncSession = Depends(get_db)):
    dean = await admin_service.get_dean_by_id(db, dean_id)
    return _to_dean_read(dean)


@router.patch("/deans/{dean_id}", response_model=AdminDeanRead)
async def admin_update_dean(
    dean_id: int,
    data: AdminDeanUpdate,
    db: AsyncSession = Depends(get_db),
):
    dean = await admin_service.update_dean(db, dean_id, data)
    return _to_dean_read(dean)


@router.delete("/deans/{dean_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_dean(dean_id: int, db: AsyncSession = Depends(get_db)):
    await admin_service.delete_dean(db, dean_id)


# ── Semesters (registration calendar) ────────────────────────────────────────


def _to_semester_read(sem) -> SemesterAdminRead:
    return SemesterAdminRead(
        id=sem.id,
        name=sem.name,
        type=sem.type,
        year=sem.year,
        start_date=sem.start_date,
        end_date=sem.end_date,
        registration_opens_at=sem.registration_opens_at,
        registration_closes_at=sem.registration_closes_at,
        add_drop_closes_at=sem.add_drop_closes_at,
        is_current=sem.is_current,
    )


@router.get("/semesters", response_model=list[SemesterAdminRead])
async def admin_list_semesters(db: AsyncSession = Depends(get_db)):
    semesters = await registration_service.list_semesters(db)
    return [_to_semester_read(s) for s in semesters]


@router.post("/semesters", response_model=SemesterAdminRead, status_code=status.HTTP_201_CREATED)
async def admin_create_semester(
    data: SemesterCreate, db: AsyncSession = Depends(get_db)
):
    sem = await registration_service.create_semester(db, data.model_dump())
    return _to_semester_read(sem)


@router.put("/semesters/{semester_id}", response_model=SemesterAdminRead)
async def admin_update_semester(
    semester_id: int,
    data: SemesterUpdate,
    db: AsyncSession = Depends(get_db),
):
    sem = await registration_service.update_semester(
        db, semester_id, data.model_dump(exclude_unset=True)
    )
    return _to_semester_read(sem)


@router.delete("/semesters/{semester_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_semester(
    semester_id: int, db: AsyncSession = Depends(get_db)
):
    await registration_service.delete_semester(db, semester_id)


@router.post("/semesters/{semester_id}/open", response_model=OpenSemesterResponse)
async def admin_open_semester(
    semester_id: int, db: AsyncSession = Depends(get_db)
):
    """Bulk-create sections for every course tagged with this semester's
    season in `course_offered_seasons`. Idempotent — courses that already
    have a section in this semester are skipped."""
    summary = await registration_service.open_semester(db, semester_id)
    return OpenSemesterResponse(**summary)


# ── Course sections ──────────────────────────────────────────────────────────


def _to_section_read(sec) -> CourseSectionAdminRead:
    instructor_name = None
    if sec.instructor:
        first = getattr(sec.instructor, "first_name", "") or ""
        last = getattr(sec.instructor, "last_name", "") or ""
        instructor_name = f"{first} {last}".strip() or None
    return CourseSectionAdminRead(
        id=sec.id,
        course_id=sec.course_id,
        course_code=sec.course.code if sec.course else None,
        course_name=sec.course.name if sec.course else None,
        semester_id=sec.semester_id,
        semester_name=sec.semester.name if sec.semester else None,
        section_code=sec.section_code,
        instructor_id=sec.instructor_id,
        instructor_name=instructor_name,
        capacity=sec.capacity,
        enrolled_count=sec.enrolled_count,
        seats_left=max(0, sec.capacity - sec.enrolled_count),
    )


@router.get("/course-sections", response_model=list[CourseSectionAdminRead])
async def admin_list_course_sections(
    semester_id: int | None = Query(None),
    course_id: int | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    sections = await registration_service.list_sections(db, semester_id, course_id)
    return [_to_section_read(s) for s in sections]


@router.post(
    "/course-sections",
    response_model=CourseSectionAdminRead,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_course_section(
    data: CourseSectionCreate, db: AsyncSession = Depends(get_db)
):
    sec = await registration_service.create_section(db, data.model_dump())
    # Refresh to pull joined relationships for the response.
    await db.refresh(sec)
    return _to_section_read(sec)


@router.put(
    "/course-sections/{section_id}", response_model=CourseSectionAdminRead
)
async def admin_update_course_section(
    section_id: int,
    data: CourseSectionUpdate,
    db: AsyncSession = Depends(get_db),
):
    sec = await registration_service.update_section(
        db, section_id, data.model_dump(exclude_unset=True)
    )
    return _to_section_read(sec)


@router.delete(
    "/course-sections/{section_id}", status_code=status.HTTP_204_NO_CONTENT
)
async def admin_delete_course_section(
    section_id: int, db: AsyncSession = Depends(get_db)
):
    await registration_service.delete_section(db, section_id)


# ── Section setup wizard (Step 6b) ──────────────────────────────────────────


def _schedule_to_read(sch) -> ScheduleEntryRead:
    return ScheduleEntryRead(
        id=sch.id,
        day_of_week=sch.day_of_week,
        start_time=str(sch.start_time),
        end_time=str(sch.end_time),
        room=sch.room,
        building=sch.building,
    )


@router.get(
    "/course-sections/{section_id}/with-schedules",
    response_model=SectionWithSchedulesRead,
)
async def admin_get_section_with_schedules(
    section_id: int, db: AsyncSession = Depends(get_db)
):
    sec, schedules = await registration_service.get_section_with_schedules(
        db, section_id
    )
    return SectionWithSchedulesRead(
        section=_to_section_read(sec),
        schedules=[_schedule_to_read(s) for s in schedules],
    )


@router.put(
    "/course-sections/{section_id}/with-schedules",
    response_model=SectionWithSchedulesRead,
)
async def admin_update_section_with_schedules(
    section_id: int,
    data: SectionWithSchedulesUpdate,
    db: AsyncSession = Depends(get_db),
):
    sec, schedules = await registration_service.update_section_with_schedules(
        db, section_id, data.model_dump(exclude_unset=True)
    )
    return SectionWithSchedulesRead(
        section=_to_section_read(sec),
        schedules=[_schedule_to_read(s) for s in schedules],
    )


@router.post(
    "/course-sections/{section_id}/check-conflicts",
    response_model=list[SectionConflictItem],
)
async def admin_check_section_conflicts(
    section_id: int,
    data: CheckConflictsRequest,
    db: AsyncSession = Depends(get_db),
):
    conflicts = await registration_service.check_section_conflicts(
        db, section_id, [s.model_dump() for s in data.schedules]
    )
    return [SectionConflictItem(**c) for c in conflicts]
