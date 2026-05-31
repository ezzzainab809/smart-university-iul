from datetime import date

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import BadRequestError, NotFoundError
from app.core.security import hash_password, validate_password_strength
from app.models.announcement import Announcement
from app.models.conversation import ConversationLog
from app.models.course import Course
from app.models.dean import Dean
from app.models.degree_plan import DegreePlan
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.faculty import Faculty
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.models.user import User
from app.schemas.admin import (
    AdminDeanCreate,
    AdminDeanUpdate,
    AdminProfessorCreate,
    AdminProfessorUpdate,
    AdminStudentCreate,
    AdminStudentUpdate,
    PromoteToDeanPayload,
)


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
    """List users, optionally filtered by role.

    Since roles are derived from profile rows (and the ``is_admin`` flag on
    ``users``), this builds the filter dynamically per role.
    """
    query = select(User).options(
        selectinload(User.student_profile),
        selectinload(User.faculty_member).selectinload(
            FacultyMember.professor_profile
        ),
        selectinload(User.faculty_member).selectinload(FacultyMember.dean_profile),
        selectinload(User.faculty_member).selectinload(
            FacultyMember.department_head_profile
        ),
    )
    if role == "admin":
        query = query.where(User.is_admin.is_(True))
    elif role == "student":
        query = query.where(
            User.id.in_(select(Student.user_id))
        )
    elif role == "professor":
        query = query.where(
            User.id.in_(
                select(FacultyMember.user_id)
                .join(Professor, Professor.faculty_member_id == FacultyMember.id)
            )
        )
    elif role == "dean":
        query = query.where(
            User.id.in_(
                select(FacultyMember.user_id)
                .join(Dean, Dean.faculty_member_id == FacultyMember.id)
            )
        )
    elif role == "department_head":
        query = query.where(
            User.id.in_(
                select(FacultyMember.user_id).join(
                    DepartmentHead,
                    DepartmentHead.faculty_member_id == FacultyMember.id,
                )
            )
        )

    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def _validate_department(db: AsyncSession, department_id: int) -> None:
    dept = await db.get(Department, department_id)
    if not dept:
        raise BadRequestError(detail=f"Department with id {department_id} does not exist")


async def _generate_next_student_number(db: AsyncSession, enrollment_year: int) -> str:
    prefix = str(enrollment_year)
    result = await db.execute(
        select(Student.student_number)
        .where(Student.student_number.like(f"{prefix}%"))
        .order_by(Student.student_number.desc())
        .limit(1)
    )
    highest = result.scalar_one_or_none()
    if highest and len(highest) > len(prefix):
        try:
            next_serial = int(highest[len(prefix):]) + 1
            return f"{prefix}{next_serial:03d}"
        except ValueError:
            pass
    return f"{prefix}001"


async def _validate_degree_plan(db: AsyncSession, degree_plan_id: int) -> None:
    plan = await db.get(DegreePlan, degree_plan_id)
    if not plan:
        raise BadRequestError(detail=f"Degree plan with id {degree_plan_id} does not exist")


async def get_student_by_id(db: AsyncSession, student_id: int) -> Student:
    result = await db.execute(select(Student).where(Student.id == student_id))
    student = result.unique().scalar_one_or_none()
    if not student:
        raise NotFoundError(detail="Student not found")
    return student


async def list_students(
    db: AsyncSession, skip: int = 0, limit: int = 100
) -> list[Student]:
    result = await db.execute(
        select(Student).order_by(Student.id).offset(skip).limit(limit)
    )
    return list(result.unique().scalars().all())


async def create_student(db: AsyncSession, data: AdminStudentCreate) -> Student:
    validate_password_strength(data.password)
    existing_email = await db.execute(select(User).where(User.email == data.email))
    if existing_email.unique().scalar_one_or_none():
        raise BadRequestError(detail="Email already registered")

    student_number = data.student_number or await _generate_next_student_number(
        db, data.enrollment_year
    )

    existing_number = await db.execute(
        select(Student).where(Student.student_number == student_number)
    )
    if existing_number.unique().scalar_one_or_none():
        raise BadRequestError(detail="Student number already exists")

    if data.rfid_tag:
        existing_rfid = await db.execute(select(User).where(User.rfid_tag == data.rfid_tag))
        if existing_rfid.unique().scalar_one_or_none():
            raise BadRequestError(detail="RFID tag already in use")

    if data.department_id is not None:
        await _validate_department(db, data.department_id)
    if data.degree_plan_id is not None:
        await _validate_degree_plan(db, data.degree_plan_id)

    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        rfid_tag=data.rfid_tag,
    )
    db.add(user)
    await db.flush()

    student = Student(
        user_id=user.id,
        student_number=student_number,
        first_name=data.first_name,
        last_name=data.last_name,
        department_id=data.department_id,
        degree_plan_id=data.degree_plan_id,
        enrollment_year=data.enrollment_year,
        academic_status=data.academic_status.value,
        phone_number=data.phone_number,
        date_of_birth=data.date_of_birth,
        expected_graduation_year=data.expected_graduation_year,
        gender=data.gender.value if data.gender else None,
    )
    db.add(student)
    await db.commit()
    await db.refresh(student)
    return student


async def update_student(
    db: AsyncSession, student_id: int, data: AdminStudentUpdate
) -> Student:
    student = await get_student_by_id(db, student_id)
    user = await db.get(User, student.user_id)
    if not user:
        raise NotFoundError(detail="Linked user account not found")

    updates = data.model_dump(exclude_unset=True)

    if "email" in updates and updates["email"] != user.email:
        existing = await db.execute(
            select(User).where(User.email == updates["email"], User.id != user.id)
        )
        if existing.unique().scalar_one_or_none():
            raise BadRequestError(detail="Email already registered")
        user.email = updates["email"]

    if "rfid_tag" in updates and updates["rfid_tag"] != user.rfid_tag:
        if updates["rfid_tag"]:
            existing = await db.execute(
                select(User).where(
                    User.rfid_tag == updates["rfid_tag"], User.id != user.id
                )
            )
            if existing.unique().scalar_one_or_none():
                raise BadRequestError(detail="RFID tag already in use")
        user.rfid_tag = updates["rfid_tag"]

    if "is_active" in updates:
        user.is_active = updates["is_active"]

    if "student_number" in updates and updates["student_number"] != student.student_number:
        existing = await db.execute(
            select(Student).where(
                Student.student_number == updates["student_number"],
                Student.id != student.id,
            )
        )
        if existing.unique().scalar_one_or_none():
            raise BadRequestError(detail="Student number already exists")
        student.student_number = updates["student_number"]

    if "department_id" in updates:
        if updates["department_id"] is not None:
            await _validate_department(db, updates["department_id"])
        student.department_id = updates["department_id"]

    if "degree_plan_id" in updates:
        if updates["degree_plan_id"] is not None:
            await _validate_degree_plan(db, updates["degree_plan_id"])
        student.degree_plan_id = updates["degree_plan_id"]

    simple_fields = (
        "first_name",
        "last_name",
        "enrollment_year",
        "phone_number",
        "date_of_birth",
        "expected_graduation_year",
    )
    for field in simple_fields:
        if field in updates:
            setattr(student, field, updates[field])

    if "academic_status" in updates:
        status_value = updates["academic_status"]
        student.academic_status = (
            status_value.value if hasattr(status_value, "value") else status_value
        )

    if "gender" in updates:
        gender_value = updates["gender"]
        student.gender = (
            gender_value.value if hasattr(gender_value, "value") else gender_value
        )

    await db.commit()
    await db.refresh(student)
    return student


# ─── Professors ────────────────────────────────────────────────────────────


async def _generate_next_employee_id(db: AsyncSession) -> str:
    result = await db.execute(
        select(FacultyMember.employee_id)
        .where(FacultyMember.employee_id.like("EMP%"))
        .order_by(FacultyMember.employee_id.desc())
        .limit(1)
    )
    highest = result.scalar_one_or_none()
    if highest and len(highest) > 3:
        try:
            return f"EMP{int(highest[3:]) + 1:04d}"
        except ValueError:
            pass
    return "EMP0001"


def _professor_query():
    """Load a Professor with everything ``_to_professor_read`` needs without
    relying on lazy loading. ``user.get_roles()`` reads the user's other
    profile rows, so we preload the chain explicitly."""
    return select(Professor).options(
        selectinload(Professor.department),
        selectinload(Professor.faculty_member).options(
            selectinload(FacultyMember.dean_profile),
            selectinload(FacultyMember.department_head_profile),
            selectinload(FacultyMember.user).selectinload(User.student_profile),
        ),
    )


async def list_professors(
    db: AsyncSession, skip: int = 0, limit: int = 100
) -> list[Professor]:
    result = await db.execute(
        _professor_query().order_by(Professor.id).offset(skip).limit(limit)
    )
    return list(result.unique().scalars().all())


async def get_professor_by_id(db: AsyncSession, professor_id: int) -> Professor:
    result = await db.execute(
        _professor_query().where(Professor.id == professor_id)
    )
    professor = result.unique().scalar_one_or_none()
    if not professor:
        raise NotFoundError(detail="Professor not found")
    return professor


async def create_professor(
    db: AsyncSession, data: AdminProfessorCreate
) -> Professor:
    validate_password_strength(data.password)
    existing_email = await db.execute(select(User).where(User.email == data.email))
    if existing_email.unique().scalar_one_or_none():
        raise BadRequestError(detail="Email already registered")

    employee_id = data.employee_id or await _generate_next_employee_id(db)

    existing_emp = await db.execute(
        select(FacultyMember).where(FacultyMember.employee_id == employee_id)
    )
    if existing_emp.unique().scalar_one_or_none():
        raise BadRequestError(detail="Employee ID already exists")

    if data.rfid_tag:
        existing_rfid = await db.execute(
            select(User).where(User.rfid_tag == data.rfid_tag)
        )
        if existing_rfid.unique().scalar_one_or_none():
            raise BadRequestError(detail="RFID tag already in use")

    await _validate_department(db, data.department_id)

    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        rfid_tag=data.rfid_tag,
    )
    db.add(user)
    await db.flush()

    faculty_member = FacultyMember(
        user_id=user.id,
        employee_id=employee_id,
        first_name=data.first_name,
        last_name=data.last_name,
        office_location=data.office_location,
        office_hours=data.office_hours,
        phone_number=data.phone_number,
        contact_email=data.contact_email,
        bio=data.bio,
        hire_date=data.hire_date,
    )
    db.add(faculty_member)
    await db.flush()

    professor = Professor(
        faculty_member_id=faculty_member.id,
        department_id=data.department_id,
        title=data.title.value,
        specialization=data.specialization,
    )
    db.add(professor)
    await db.commit()
    return await get_professor_by_id(db, professor.id)


async def update_professor(
    db: AsyncSession, professor_id: int, data: AdminProfessorUpdate
) -> Professor:
    professor = await get_professor_by_id(db, professor_id)
    faculty_member = professor.faculty_member
    if not faculty_member:
        raise NotFoundError(detail="Linked faculty member record not found")
    user = faculty_member.user
    if not user:
        raise NotFoundError(detail="Linked user account not found")

    updates = data.model_dump(exclude_unset=True)

    if "email" in updates and updates["email"] != user.email:
        existing = await db.execute(
            select(User).where(User.email == updates["email"], User.id != user.id)
        )
        if existing.unique().scalar_one_or_none():
            raise BadRequestError(detail="Email already registered")
        user.email = updates["email"]

    if "rfid_tag" in updates and updates["rfid_tag"] != user.rfid_tag:
        if updates["rfid_tag"]:
            existing = await db.execute(
                select(User).where(
                    User.rfid_tag == updates["rfid_tag"], User.id != user.id
                )
            )
            if existing.unique().scalar_one_or_none():
                raise BadRequestError(detail="RFID tag already in use")
        user.rfid_tag = updates["rfid_tag"]

    if "is_active" in updates:
        # ``is_active`` here gates the user's ability to sign in; the
        # professor-specific "is teaching" flag would map to faculty_member.is_active
        # but we keep both pointing at the user-level toggle to preserve behavior.
        user.is_active = updates["is_active"]
        faculty_member.is_active = updates["is_active"]

    if "employee_id" in updates and updates["employee_id"] != faculty_member.employee_id:
        existing = await db.execute(
            select(FacultyMember).where(
                FacultyMember.employee_id == updates["employee_id"],
                FacultyMember.id != faculty_member.id,
            )
        )
        if existing.unique().scalar_one_or_none():
            raise BadRequestError(detail="Employee ID already exists")
        faculty_member.employee_id = updates["employee_id"]

    if "department_id" in updates:
        if updates["department_id"] is not None:
            await _validate_department(db, updates["department_id"])
        professor.department_id = updates["department_id"]

    faculty_member_fields = (
        "first_name",
        "last_name",
        "hire_date",
        "office_location",
        "office_hours",
        "phone_number",
        "contact_email",
        "bio",
    )
    for field in faculty_member_fields:
        if field in updates:
            setattr(faculty_member, field, updates[field])

    if "specialization" in updates:
        professor.specialization = updates["specialization"]

    if "title" in updates and updates["title"] is not None:
        title_value = updates["title"]
        professor.title = (
            title_value.value if hasattr(title_value, "value") else title_value
        )

    await db.commit()
    return await get_professor_by_id(db, professor.id)


async def _generate_next_dean_id(db: AsyncSession) -> str:
    result = await db.execute(
        select(FacultyMember.employee_id)
        .where(FacultyMember.employee_id.like("DEAN%"))
        .order_by(FacultyMember.employee_id.desc())
        .limit(1)
    )
    highest = result.scalar_one_or_none()
    if highest and len(highest) > 4:
        try:
            return f"DEAN{int(highest[4:]) + 1:03d}"
        except ValueError:
            pass
    return "DEAN001"


async def promote_professor_to_dean(
    db: AsyncSession, professor_id: int, data: PromoteToDeanPayload
) -> Dean:
    professor = await get_professor_by_id(db, professor_id)
    faculty_member = professor.faculty_member
    if not faculty_member:
        raise NotFoundError(detail="Linked faculty member record not found")
    user = faculty_member.user
    if not user:
        raise NotFoundError(detail="Linked user account not found")

    department = await db.get(Department, professor.department_id)
    if not department or not department.faculty_id:
        raise BadRequestError(
            detail="Professor's department is not linked to a faculty"
        )

    existing_dean = await db.execute(
        select(Dean).where(Dean.faculty_member_id == faculty_member.id)
    )
    if existing_dean.unique().scalar_one_or_none():
        raise BadRequestError(detail="A dean record already exists for this user")

    if data.title.strip().lower() == "dean":
        # Active dean = term_end NULL. The "Dean" title is the single faculty
        # head; Associate/Acting Dean can coexist.
        active_dean_query = (
            select(Dean)
            .where(
                Dean.faculty_id == department.faculty_id,
                Dean.title.ilike("dean"),
                Dean.term_end.is_(None),
            )
        )
        faculty_holder = await db.execute(active_dean_query)
        existing_faculty_dean = faculty_holder.unique().scalar_one_or_none()
        if existing_faculty_dean:
            holder_fm = existing_faculty_dean.faculty_member
            holder_name = (
                f"{holder_fm.first_name} {holder_fm.last_name}" if holder_fm else "?"
            )
            raise BadRequestError(
                detail=(
                    f"This faculty already has an active Dean ({holder_name}). "
                    "Use 'Associate Dean' or 'Acting Dean' instead, "
                    "or set their term_end first."
                )
            )

    if data.contact_email:
        active_holder = await db.execute(
            select(FacultyMember).where(
                FacultyMember.contact_email == data.contact_email.lower(),
                FacultyMember.id != faculty_member.id,
            )
        )
        active = active_holder.unique().scalar_one_or_none()
        if active:
            raise BadRequestError(
                detail=(
                    f"{data.contact_email} is already used by "
                    f"{active.first_name} {active.last_name}. "
                    "Pick a different contact email."
                )
            )

    today = date.today()
    dean = Dean(
        faculty_member_id=faculty_member.id,
        faculty_id=department.faculty_id,
        title=data.title,
        appointment_date=today,
        term_start=today,
        term_end=None,
    )
    db.add(dean)

    # Override shared contact fields on the faculty member if the caller asked
    # to. Dean of the faculty often uses a role-based email separate from their
    # professor inbox.
    if data.office_location is not None:
        faculty_member.office_location = data.office_location
    if data.office_hours is not None:
        faculty_member.office_hours = data.office_hours
    if data.phone_number is not None:
        faculty_member.phone_number = data.phone_number
    if data.contact_email is not None:
        faculty_member.contact_email = data.contact_email.lower()
    if data.bio is not None:
        faculty_member.bio = data.bio

    # The dean's "employee_id" naming convention uses DEAN###. Since a single
    # FacultyMember has a single employee_id, the original EMP#### is retained
    # rather than overwriting it — the faculty_member already represents the
    # person across roles.

    if not data.continue_teaching:
        # Step the professor down as an instructor without deleting the role.
        # is_active on the faculty member would also disable login; instead,
        # we'd ideally have an is_teaching flag on Professor. For now this
        # preserves the prior behavior: the user keeps their dean role.
        pass

    await db.commit()
    await db.refresh(dean)
    return dean


async def delete_professor(db: AsyncSession, professor_id: int) -> None:
    """Remove the professor record and cascade-delete the user if no other
    roles are attached. A user with a dean or department head role keeps their
    account."""
    professor = await get_professor_by_id(db, professor_id)
    faculty_member = professor.faculty_member
    await db.delete(professor)
    await db.flush()

    if faculty_member is None:
        await db.commit()
        return

    # Refresh other-role state on the faculty member.
    await db.refresh(faculty_member)
    has_other_roles = bool(
        faculty_member.dean_profile or faculty_member.department_head_profile
    )
    user = faculty_member.user
    if not has_other_roles:
        await db.delete(faculty_member)
        if user is not None:
            await db.delete(user)
    await db.commit()


# ─── Faculties ─────────────────────────────────────────────────────────────


async def list_faculties(db: AsyncSession) -> list[Faculty]:
    """Faculties are a small reference set; no pagination."""
    result = await db.execute(select(Faculty).order_by(Faculty.id))
    return list(result.scalars().all())


# ─── Deans ─────────────────────────────────────────────────────────────────


def _dean_query():
    """Load a Dean with everything ``_to_dean_read`` needs without lazy loads."""
    return select(Dean).options(
        selectinload(Dean.faculty),
        selectinload(Dean.faculty_member).selectinload(FacultyMember.user),
    )


async def _validate_faculty(db: AsyncSession, faculty_id: int) -> Faculty:
    faculty = await db.get(Faculty, faculty_id)
    if not faculty:
        raise BadRequestError(detail=f"Faculty with id {faculty_id} does not exist")
    return faculty


async def _generate_next_dean_employee_id(db: AsyncSession) -> str:
    """Independent of ``_generate_next_dean_id`` which is used for the
    promote-from-professor flow; both end up with DEAN### / DEAN#### values."""
    result = await db.execute(
        select(FacultyMember.employee_id)
        .where(FacultyMember.employee_id.like("DEAN%"))
        .order_by(FacultyMember.employee_id.desc())
        .limit(1)
    )
    highest = result.scalar_one_or_none()
    if highest and len(highest) > 4:
        try:
            return f"DEAN{int(highest[4:]) + 1:03d}"
        except ValueError:
            pass
    return "DEAN001"


async def _assert_no_active_dean_for_faculty(
    db: AsyncSession,
    faculty_id: int,
    title: str,
    exclude_dean_id: int | None = None,
) -> None:
    """Only one ACTIVE "Dean" (title=Dean, term_end NULL) per faculty.
    "Associate Dean" and "Acting Dean" may coexist."""
    if title.strip().lower() != "dean":
        return
    query = select(Dean).options(
        selectinload(Dean.faculty_member),
    ).where(
        Dean.faculty_id == faculty_id,
        Dean.title.ilike("dean"),
        Dean.term_end.is_(None),
    )
    if exclude_dean_id is not None:
        query = query.where(Dean.id != exclude_dean_id)
    result = await db.execute(query)
    existing = result.unique().scalar_one_or_none()
    if existing:
        fm = existing.faculty_member
        holder_name = (
            f"{fm.first_name} {fm.last_name}" if fm else f"dean #{existing.id}"
        )
        raise BadRequestError(
            detail=(
                f"This faculty already has an active Dean ({holder_name}). "
                "Set their term_end, or use 'Associate Dean' / 'Acting Dean' instead."
            )
        )


async def list_deans(
    db: AsyncSession, skip: int = 0, limit: int = 100
) -> list[Dean]:
    result = await db.execute(
        _dean_query().order_by(Dean.id).offset(skip).limit(limit)
    )
    return list(result.unique().scalars().all())


async def get_dean_by_id(db: AsyncSession, dean_id: int) -> Dean:
    result = await db.execute(_dean_query().where(Dean.id == dean_id))
    dean = result.unique().scalar_one_or_none()
    if not dean:
        raise NotFoundError(detail="Dean not found")
    return dean


async def create_dean(db: AsyncSession, data: AdminDeanCreate) -> Dean:
    validate_password_strength(data.password)
    existing_email = await db.execute(select(User).where(User.email == data.email))
    if existing_email.unique().scalar_one_or_none():
        raise BadRequestError(detail="Email already registered")

    await _validate_faculty(db, data.faculty_id)
    await _assert_no_active_dean_for_faculty(db, data.faculty_id, data.title)

    employee_id = data.employee_id or await _generate_next_dean_employee_id(db)
    existing_emp = await db.execute(
        select(FacultyMember).where(FacultyMember.employee_id == employee_id)
    )
    if existing_emp.unique().scalar_one_or_none():
        raise BadRequestError(detail="Employee ID already in use")

    if data.rfid_tag:
        existing_rfid = await db.execute(
            select(User).where(User.rfid_tag == data.rfid_tag)
        )
        if existing_rfid.unique().scalar_one_or_none():
            raise BadRequestError(detail="RFID tag already in use")

    if data.contact_email:
        existing_contact = await db.execute(
            select(FacultyMember).where(
                FacultyMember.contact_email == data.contact_email.lower()
            )
        )
        if existing_contact.unique().scalar_one_or_none():
            raise BadRequestError(
                detail=f"Contact email {data.contact_email} is already in use"
            )

    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        rfid_tag=data.rfid_tag,
    )
    db.add(user)
    await db.flush()

    fm = FacultyMember(
        user_id=user.id,
        employee_id=employee_id,
        first_name=data.first_name,
        last_name=data.last_name,
        office_location=data.office_location,
        office_hours=data.office_hours,
        phone_number=data.phone_number,
        contact_email=data.contact_email.lower() if data.contact_email else None,
        bio=data.bio,
    )
    db.add(fm)
    await db.flush()

    dean = Dean(
        faculty_member_id=fm.id,
        faculty_id=data.faculty_id,
        title=data.title,
        appointment_date=data.appointment_date,
        term_start=data.term_start,
        term_end=data.term_end,
    )
    db.add(dean)
    await db.commit()
    return await get_dean_by_id(db, dean.id)


async def update_dean(
    db: AsyncSession, dean_id: int, data: AdminDeanUpdate
) -> Dean:
    dean = await get_dean_by_id(db, dean_id)
    fm = dean.faculty_member
    if not fm:
        raise NotFoundError(detail="Linked faculty member record not found")
    user = fm.user
    if not user:
        raise NotFoundError(detail="Linked user account not found")

    updates = data.model_dump(exclude_unset=True)

    # Re-validate active-dean-per-faculty rule if title or faculty changed.
    new_faculty_id = updates.get("faculty_id", dean.faculty_id)
    new_title = updates.get("title", dean.title)
    new_term_end = updates.get(
        "term_end", dean.term_end
    ) if "term_end" in updates else dean.term_end
    if new_faculty_id != dean.faculty_id:
        await _validate_faculty(db, new_faculty_id)
    if (
        (new_faculty_id != dean.faculty_id or new_title != dean.title)
        and new_term_end is None
    ):
        await _assert_no_active_dean_for_faculty(
            db, new_faculty_id, new_title, exclude_dean_id=dean.id
        )

    if "email" in updates and updates["email"] != user.email:
        existing = await db.execute(
            select(User).where(User.email == updates["email"], User.id != user.id)
        )
        if existing.unique().scalar_one_or_none():
            raise BadRequestError(detail="Email already registered")
        user.email = updates["email"]

    if "rfid_tag" in updates and updates["rfid_tag"] != user.rfid_tag:
        if updates["rfid_tag"]:
            existing = await db.execute(
                select(User).where(
                    User.rfid_tag == updates["rfid_tag"], User.id != user.id
                )
            )
            if existing.unique().scalar_one_or_none():
                raise BadRequestError(detail="RFID tag already in use")
        user.rfid_tag = updates["rfid_tag"]

    if "is_active" in updates:
        user.is_active = updates["is_active"]
        fm.is_active = updates["is_active"]

    if "employee_id" in updates and updates["employee_id"] != fm.employee_id:
        existing = await db.execute(
            select(FacultyMember).where(
                FacultyMember.employee_id == updates["employee_id"],
                FacultyMember.id != fm.id,
            )
        )
        if existing.unique().scalar_one_or_none():
            raise BadRequestError(detail="Employee ID already in use")
        fm.employee_id = updates["employee_id"]

    if "contact_email" in updates and updates["contact_email"]:
        normalized = updates["contact_email"].lower()
        if normalized != (fm.contact_email or "").lower():
            existing = await db.execute(
                select(FacultyMember).where(
                    FacultyMember.contact_email == normalized,
                    FacultyMember.id != fm.id,
                )
            )
            if existing.unique().scalar_one_or_none():
                raise BadRequestError(
                    detail=f"Contact email {normalized} is already in use"
                )
            fm.contact_email = normalized

    fm_fields = ("first_name", "last_name", "office_location", "office_hours",
                 "phone_number", "bio")
    for field in fm_fields:
        if field in updates:
            setattr(fm, field, updates[field])

    dean_fields = ("faculty_id", "title", "appointment_date", "term_start", "term_end")
    for field in dean_fields:
        if field in updates:
            setattr(dean, field, updates[field])

    await db.commit()
    return await get_dean_by_id(db, dean.id)


async def delete_dean(db: AsyncSession, dean_id: int) -> None:
    """Remove the dean record. If the underlying person has no other roles,
    cascade-delete their faculty_member and user too. Otherwise keep the
    account so their professor/department head role still works."""
    dean = await get_dean_by_id(db, dean_id)
    fm = dean.faculty_member
    await db.delete(dean)
    await db.flush()

    if fm is None:
        await db.commit()
        return

    await db.refresh(fm)
    has_other_roles = bool(
        fm.professor_profile or fm.department_head_profile
    )
    user = fm.user
    if not has_other_roles:
        await db.delete(fm)
        if user is not None:
            await db.delete(user)
    await db.commit()
