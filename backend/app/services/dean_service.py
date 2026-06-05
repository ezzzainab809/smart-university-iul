"""Dean service layer."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.dean import Dean
from app.models.enums import EnrollmentStatus
from app.models.faculty import Faculty
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.services.student_service import calculate_gpa


async def get_dean_by_user_id(db: AsyncSession, user_id: int) -> Dean:
    """Get dean by user ID (joined via the shared faculty_member row)."""
    result = await db.execute(
        select(Dean)
        .join(FacultyMember, Dean.faculty_member_id == FacultyMember.id)
        .options(selectinload(Dean.faculty))
        .where(FacultyMember.user_id == user_id)
    )
    dean = result.scalar_one_or_none()
    if not dean:
        raise NotFoundError("Dean profile not found")
    return dean


async def get_faculty_statistics(db: AsyncSession, faculty_id: int) -> dict:
    """Get statistics for a faculty."""
    # Get all departments in the faculty
    departments = await db.execute(
        select(Department.id).where(Department.faculty_id == faculty_id)
    )
    department_ids = [d[0] for d in departments.all()]

    if not department_ids:
        return {
            "department_count": 0,
            "professor_count": 0,
            "student_count": 0,
            "course_count": 0,
            "average_gpa": 0.0,
        }

    # Count professors across all departments
    prof_count = await db.execute(
        select(func.count(Professor.id)).where(
            Professor.department_id.in_(department_ids)
        )
    )
    professor_count = prof_count.scalar() or 0

    # Count students across all departments
    student_count = await db.execute(
        select(func.count(Student.id)).where(
            Student.department_id.in_(department_ids)
        )
    )
    student_count_result = student_count.scalar() or 0

    # Count courses across all departments
    from app.models.course import Course

    course_count = await db.execute(
        select(func.count(Course.id)).where(
            Course.department_id.in_(department_ids)
        )
    )
    course_count_result = course_count.scalar() or 0

    # Calculate average GPA for faculty students
    enrolled_students = await db.execute(
        select(Student.id).where(Student.department_id.in_(department_ids))
    )
    student_ids = [s[0] for s in enrolled_students.all()]

    total_gpa = 0.0
    gpa_count = 0
    for student_id in student_ids[:100]:  # Limit for performance
        try:
            gpa_info = await calculate_gpa(db, student_id)
            total_gpa += gpa_info["gpa"]
            gpa_count += 1
        except Exception:
            continue

    avg_gpa = total_gpa / gpa_count if gpa_count > 0 else 0.0

    # Count currently enrolled students. Path is enrollment → course_section
    # → course, because StudentEnrollment points at a section, not directly
    # at a course.
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment

    enrollment_count = await db.execute(
        select(func.count(StudentEnrollment.id))
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(StudentEnrollment.status == EnrollmentStatus.ENROLLED.value)
        .where(Course.department_id.in_(department_ids))
    )
    enrollment_count_result = enrollment_count.scalar() or 0

    return {
        "department_count": len(department_ids),
        "professor_count": professor_count,
        "student_count": student_count_result,
        "course_count": course_count_result,
        "average_gpa": round(avg_gpa, 2),
        "current_enrollment_count": enrollment_count_result,
    }

async def get_faculty_departments(
    db: AsyncSession, faculty_id: int
) -> list[dict]:
    """All departments in the faculty with rolled-up stats for the Dean overview."""
    from app.models.attendance import Attendance
    from app.models.course import Course
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment
    from sqlalchemy import case, or_  # noqa: F401 — case used in subquery below

    result = await db.execute(
        select(Department)
        .options(
            selectinload(Department.head),
            selectinload(Department.professors),
        )
        .where(Department.faculty_id == faculty_id)
    )
    departments = list(result.unique().scalars().all())

    department_data = []
    for dept in departments:
        # Counts
        student_count = (await db.execute(
            select(func.count(Student.id)).where(Student.department_id == dept.id)
        )).scalar() or 0
        course_count = (await db.execute(
            select(func.count(Course.id)).where(Course.department_id == dept.id)
        )).scalar() or 0

        # Avg GPA (reuse calculate_gpa per student, average them).
        # Capped at 100 students for performance — same pattern as the
        # faculty-wide stat. Fine for our demo data sizes.
        student_rows = (await db.execute(
            select(Student.id).where(Student.department_id == dept.id)
        )).all()
        total_gpa, gpa_count = 0.0, 0
        for (sid,) in student_rows[:100]:
            try:
                total_gpa += (await calculate_gpa(db, sid))["gpa"]
                gpa_count += 1
            except Exception:
                continue
        avg_gpa = round(total_gpa / gpa_count, 2) if gpa_count > 0 else 0.0

        # At-risk: any enrollment with attendance < 75% OR total_grade < 60.
        att_pct_subq = (
            select(
                Attendance.enrollment_id.label("eid"),
                (
                    func.sum(case((Attendance.status.in_(["present", "late"]), 1), else_=0))
                    * 100.0
                    / func.nullif(func.count(), 0)
                ).label("pct"),
            )
            .group_by(Attendance.enrollment_id)
            .subquery()
        )
        risk_rows = (await db.execute(
            select(StudentEnrollment.student_id, StudentEnrollment.total_grade, att_pct_subq.c.pct)
            .outerjoin(att_pct_subq, att_pct_subq.c.eid == StudentEnrollment.id)
            .join(Student, Student.id == StudentEnrollment.student_id)
            .where(Student.department_id == dept.id)
        )).all()
        at_risk_set: set[int] = set()
        for sid, total_grade, att_pct in risk_rows:
            grade_risk = total_grade is not None and float(total_grade) < 60
            att_risk  = att_pct      is not None and float(att_pct)     < 75
            if grade_risk or att_risk:
                at_risk_set.add(sid)

        department_data.append({
            "id": dept.id,
            "name": dept.name,
            "code": dept.code,
            "description": dept.description,
            "head": (
                {"id": dept.head.id, "name": f"{dept.head.first_name} {dept.head.last_name}"}
                if dept.head else None
            ),
            "professor_count": len(dept.professors or []),
            "student_count": int(student_count),
            "course_count": int(course_count),
            "avg_gpa": avg_gpa,
            "at_risk_count": len(at_risk_set),
        })

    # Sort by code for stable bar-chart ordering.
    department_data.sort(key=lambda d: d["code"])
    return department_data




async def get_faculty_department_heads(
    db: AsyncSession, faculty_id: int
) -> list[dict]:
    """Get all department heads in a faculty."""
    # Get all departments in the faculty
    departments = await db.execute(
        select(Department.id).where(Department.faculty_id == faculty_id)
    )
    department_ids = [d[0] for d in departments.all()]

    # Get department heads for these departments. .unique() needed because
    # DepartmentHead has joined eager loads (faculty_member, headed_department).
    result = await db.execute(
        select(DepartmentHead)
        .options(selectinload(DepartmentHead.department))
        .where(DepartmentHead.department_id.in_(department_ids))
    )
    dept_heads = list(result.unique().scalars().all())

    return [
        {
            "id": dh.id,
            "employee_id": dh.employee_id,
            "name": f"{dh.first_name} {dh.last_name}",
            "title": dh.title,
            "department": dh.department.name if dh.department else None,
            "department_id": dh.department_id,
            "term_start": str(dh.term_start),
            "term_end": str(dh.term_end) if dh.term_end else None,
        }
        for dh in dept_heads
    ]


async def assign_department_head(
    db: AsyncSession, department_id: int, dept_head_id: int,
    faculty_id: int | None = None,
) -> dict:
    """Assign a department head to a department. The previous HoD's
    DepartmentHead row is deleted entirely so they lose their HoD role
    (and can no longer log in via /hod/login)."""
    result = await db.execute(
        select(DepartmentHead).where(DepartmentHead.id == dept_head_id)
    )
    dept_head = result.scalar_one_or_none()
    if not dept_head:
        raise NotFoundError("Department head not found")

    dept_q = select(Department).where(Department.id == department_id)
    if faculty_id is not None:
        dept_q = dept_q.where(Department.faculty_id == faculty_id)
    dept_result = await db.execute(dept_q)
    department = dept_result.scalar_one_or_none()
    if not department:
        raise NotFoundError("Department not found")

    department.head_of_department_id = dept_head_id

    # Delete any other DepartmentHead row that was attached to this dept —
    # the prior incumbent loses their HoD role + we clear orphan rows.
    prior = (await db.execute(
        select(DepartmentHead)
        .where(DepartmentHead.department_id == department_id)
        .where(DepartmentHead.id != dept_head_id)
    )).unique().scalars().all()
    for ph in prior:
        await db.delete(ph)

    # Move the new HoD's record onto this dept (in case they were marked
    # against an old one).
    dept_head.department_id = department_id

    await db.commit()
    return {
        "department_id": department.id,
        "department_name": department.name,
        "department_head_id": dept_head.id,
        "department_head_name": f"{dept_head.first_name} {dept_head.last_name}",
    }


async def create_faculty_announcement(
    db: AsyncSession, faculty_id: int, title: str, content: str, priority: str = "normal"
) -> dict:
    """Create a faculty-level announcement."""
    from app.models.announcement import Announcement

    announcement = Announcement(
        title=title,
        content=content,
        faculty_id=faculty_id,
        priority=priority,
        is_active=True,
    )
    db.add(announcement)
    await db.commit()
    await db.refresh(announcement)

    return {
        "id": announcement.id,
        "title": announcement.title,
        "content": announcement.content,
        "priority": announcement.priority,
        "created_at": announcement.created_at,
    }


async def create_department_for_dean(
    db: AsyncSession,
    faculty_id: int,
    name: str,
    code: str,
    description: str | None = None,
    head_dept_head_id: int | None = None,
    head_professor_id: int | None = None,
) -> dict:
    """Create a new department under the dean's faculty AND assign its founding HoD.
    The HoD source can be either:
      - head_dept_head_id: an existing HoD to transfer (their old dept goes vacant)
      - head_professor_id: an existing professor to promote (they move to the new dept)
    Exactly one is required."""
    from datetime import date
    from app.core.exceptions import BadRequestError, NotFoundError

    if not head_dept_head_id and not head_professor_id:
        raise BadRequestError(
            detail="A new department must be created with an initial HoD — "
                   "provide either head_dept_head_id or head_professor_id."
        )
    if head_dept_head_id and head_professor_id:
        raise BadRequestError(
            detail="Provide only one of head_dept_head_id or head_professor_id."
        )

    # Code uniqueness check
    clash = (await db.execute(
        select(Department).where(Department.code == code.strip())
    )).unique().scalar_one_or_none()
    if clash:
        raise BadRequestError(detail=f"A department with code '{code}' already exists.")

    today = date.today()
    dept = Department(
        name=name.strip(),
        code=code.strip(),
        description=(description or "").strip() or None,
        faculty_id=faculty_id,
    )
    db.add(dept)
    await db.flush()  # so we have dept.id

    if head_dept_head_id is not None:
        head = (await db.execute(
            select(DepartmentHead).where(DepartmentHead.id == head_dept_head_id)
        )).unique().scalars().first()
        if head is None:
            raise NotFoundError("HoD not found.")
        # Vacate the old dept this HoD was leading
        if head.department_id and head.department_id != dept.id:
            old = (await db.execute(
                select(Department).where(Department.id == head.department_id)
            )).unique().scalar_one_or_none()
            if old:
                old.head_of_department_id = None
        head.department_id = dept.id
        head.term_start = today
        head.term_end = None
        dept.head_of_department_id = head.id
        head_id = head.id
    else:
        # Promote an existing professor; also move them into the new dept.
        prof = (await db.execute(
            select(Professor).where(Professor.id == head_professor_id)
        )).unique().scalars().first()
        if prof is None:
            raise NotFoundError("Professor not found.")
        # Validate the prof belongs to this faculty
        old_dept = (await db.execute(
            select(Department).where(Department.id == prof.department_id)
        )).unique().scalar_one_or_none()
        if not old_dept or old_dept.faculty_id != faculty_id:
            raise BadRequestError(detail="Professor must be in your faculty.")

        prof.department_id = dept.id

        existing_dh = (await db.execute(
            select(DepartmentHead)
            .where(DepartmentHead.faculty_member_id == prof.faculty_member_id)
        )).unique().scalars().first()
        if existing_dh is not None:
            existing_dh.department_id = dept.id
            existing_dh.term_start = today
            existing_dh.term_end = None
            head_id = existing_dh.id
        else:
            new_dh = DepartmentHead(
                faculty_member_id=prof.faculty_member_id,
                department_id=dept.id,
                title="Department Head",
                appointment_date=today,
                term_start=today,
                term_end=None,
            )
            db.add(new_dh)
            await db.flush()
            head_id = new_dh.id
        dept.head_of_department_id = head_id

    await db.commit()
    return {
        "id": dept.id,
        "name": dept.name,
        "code": dept.code,
        "description": dept.description,
        "faculty_id": dept.faculty_id,
        "head_of_department_id": head_id,
    }
async def delete_department_for_dean(
    db: AsyncSession, faculty_id: int, department_id: int
) -> dict:
    """Delete a department. Refuses if any students, professors, or courses
    are still attached — they must be moved out first. Deletes the HoD row(s)
    of the dept too, so the former HoD loses their HoD role."""
    from app.core.exceptions import BadRequestError, NotFoundError
    from app.models.course import Course

    dept = (await db.execute(
        select(Department)
        .where(Department.id == department_id)
        .where(Department.faculty_id == faculty_id)
    )).unique().scalars().first()
    if dept is None:
        raise NotFoundError("Department not found in your faculty.")

    student_count = (await db.execute(
        select(func.count(Student.id)).where(Student.department_id == dept.id)
    )).scalar() or 0
    prof_count = (await db.execute(
        select(func.count(Professor.id)).where(Professor.department_id == dept.id)
    )).scalar() or 0
    course_count = (await db.execute(
        select(func.count(Course.id)).where(Course.department_id == dept.id)
    )).scalar() or 0

    blockers = []
    if student_count > 0: blockers.append(f"{student_count} student(s)")
    if prof_count > 0:    blockers.append(f"{prof_count} professor(s)")
    if course_count > 0:  blockers.append(f"{course_count} course(s)")
    if blockers:
        raise BadRequestError(
            detail=(
                f"Cannot delete {dept.code}: still has {', '.join(blockers)}. "
                "Move them to another department first."
            )
        )

    dept_name = dept.name

    # Drop any DepartmentHead rows tied to this dept (former HoD loses role)
    dh_rows = (await db.execute(
        select(DepartmentHead).where(DepartmentHead.department_id == dept.id)
    )).unique().scalars().all()
    for dh in dh_rows:
        await db.delete(dh)

    dept.head_of_department_id = None
    await db.delete(dept)
    await db.commit()
    return {"deleted": True, "id": department_id, "name": dept_name}


async def get_faculty_professors(
    db: AsyncSession, faculty_id: int
) -> list[dict]:
    """List all professors across the faculty (any dept). Used for the
    'promote to HoD' picker when creating a new dept."""
    from app.models.faculty_member import FacultyMember

    rows = (await db.execute(
        select(
            Professor.id, FacultyMember.first_name, FacultyMember.last_name,
            Professor.title, Department.code, Department.id.label("dept_id"),
        )
        .join(FacultyMember, FacultyMember.id == Professor.faculty_member_id)
        .join(Department, Department.id == Professor.department_id)
        .where(Department.faculty_id == faculty_id)
        .order_by(FacultyMember.last_name, FacultyMember.first_name)
    )).all()

    return [
        {
            "id": pid,
            "name": f"{fn} {ln}",
            "title": title,
            "department": dept_code,
            "department_id": dept_id,
        }
        for pid, fn, ln, title, dept_code, dept_id in rows
    ]

async def get_faculty_at_risk_students(
    db: AsyncSession, faculty_id: int, department_code: str | None = None
) -> list[dict]:
    """All at-risk students in the faculty with per-course reasons.
    Optionally filter to one department by code."""
    from datetime import date
    from sqlalchemy import case
    from app.models.attendance import Attendance
    from app.models.course import Course
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment

    dept_q = select(Department).where(Department.faculty_id == faculty_id)
    if department_code:
        dept_q = dept_q.where(Department.code.ilike(department_code.strip()))
    depts = (await db.execute(dept_q)).unique().scalars().all()
    if not depts:
        return []
    dept_map = {d.id: d.code for d in depts}
    dept_ids = list(dept_map.keys())

    current_year = date.today().year
    student_rows = (await db.execute(
        select(
            Student.id, Student.first_name, Student.last_name,
            Student.student_number, Student.department_id, Student.enrollment_year,
        ).where(Student.department_id.in_(dept_ids))
    )).all()
    if not student_rows:
        return []

    students_by_id = {
        sid: {
            "name": f"{fn} {ln}",
            "student_number": num,
            "department": dept_map.get(dept_id, "—"),
            "year_level": max(1, min(5, current_year - enroll_year + 1)),
        }
        for sid, fn, ln, num, dept_id, enroll_year in student_rows
    }

    # Pre-aggregate attendance % per enrollment.
    att_pct_subq = (
        select(
            Attendance.enrollment_id.label("eid"),
            (
                func.sum(case((Attendance.status.in_(["present", "late"]), 1), else_=0))
                * 100.0
                / func.nullif(func.count(), 0)
            ).label("pct"),
        )
        .group_by(Attendance.enrollment_id)
        .subquery()
    )
    enroll_rows = (await db.execute(
        select(
            StudentEnrollment.student_id, Course.code,
            StudentEnrollment.total_grade, att_pct_subq.c.pct,
        )
        .outerjoin(att_pct_subq, att_pct_subq.c.eid == StudentEnrollment.id)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(StudentEnrollment.student_id.in_(list(students_by_id.keys())))
    )).all()

    reasons_by_student: dict[int, list[str]] = {}
    for sid, code, total, att_pct in enroll_rows:
        bits = []
        if total is not None and float(total) < 60:
            bits.append(f"{code} grade {float(total):.0f}/100")
        if att_pct is not None and float(att_pct) < 75:
            bits.append(f"{code} attendance {float(att_pct):.0f}%")
        if bits:
            reasons_by_student.setdefault(sid, []).extend(bits)

    result = []
    for sid, reasons in reasons_by_student.items():
        s = students_by_id[sid]
        yr = s["year_level"]
        result.append({
            "student_number": s["student_number"],
            "name": s["name"],
            "department": s["department"],
            "year": f"Year {yr}{'+' if yr == 5 else ''}",
            "reasons": "; ".join(reasons[:5]),
            "reason_count": len(reasons),
        })
    # Worst offenders first (most reasons), grouped by dept
    return sorted(result, key=lambda r: (r["department"], -r["reason_count"]))
async def get_faculty_students(
    db: AsyncSession,
    faculty_id: int,
    department_code: str | None = None,
    min_gpa: float | None = None,
    max_gpa: float | None = None,
    student_number: str | None = None,
    name: str | None = None,
    sort_by: str = "gpa_desc",
    limit: int = 25,
) -> list[dict]:
    """Search/filter students across the faculty by dept, GPA range, name, or
    student number. Returns name + GPA + credits + dept for each hit."""
    from datetime import date

    dept_q = select(Department).where(Department.faculty_id == faculty_id)
    if department_code:
        dept_q = dept_q.where(Department.code.ilike(department_code.strip()))
    depts = (await db.execute(dept_q)).unique().scalars().all()
    if not depts:
        return []
    dept_map = {d.id: d.code for d in depts}

    student_q = select(Student).where(Student.department_id.in_(list(dept_map.keys())))
    if student_number:
        student_q = student_q.where(Student.student_number.ilike(f"%{student_number.strip()}%"))
    if name:
        n = name.strip()
        student_q = student_q.where(
            (Student.first_name.ilike(f"%{n}%")) | (Student.last_name.ilike(f"%{n}%"))
        )
    student_q = student_q.limit(200)  # safety cap before GPA computation
    students = (await db.execute(student_q)).unique().scalars().all()

    current_year = date.today().year
    rows: list[dict] = []
    for s in students:
        try:
            gpa_info = await calculate_gpa(db, s.id)
        except Exception:
            continue
        gpa = gpa_info["gpa"]
        if min_gpa is not None and gpa < min_gpa: continue
        if max_gpa is not None and gpa > max_gpa: continue
        year_level = max(1, min(5, current_year - s.enrollment_year + 1))
        rows.append({
            "student_number": s.student_number,
            "name": f"{s.first_name} {s.last_name}",
            "department": dept_map.get(s.department_id, "—"),
            "year": f"Year {year_level}{'+' if year_level == 5 else ''}",
            "gpa": gpa,
            "credits_earned": gpa_info["total_credits_earned"],
        })

    if sort_by == "gpa_asc":
        rows.sort(key=lambda r: r["gpa"])
    elif sort_by == "name":
        rows.sort(key=lambda r: r["name"].lower())
    else:  # gpa_desc default
        rows.sort(key=lambda r: -r["gpa"])

    return rows[:max(1, min(100, int(limit)))]
async def get_department_detail_for_dean(
    db: AsyncSession, faculty_id: int, department_id: int
) -> dict:
    """Per-dept detail for the Dean: HoD profile + stats + professors + at-risk."""
    from datetime import date
    from sqlalchemy import case
    from app.core.exceptions import NotFoundError
    from app.models.attendance import Attendance
    from app.models.course import Course
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment
    from app.models.faculty_member import FacultyMember

    dept = (await db.execute(
        select(Department)
        .options(
            selectinload(Department.head),
            selectinload(Department.professors).selectinload(Professor.faculty_member),
        )
        .where(Department.id == department_id)
        .where(Department.faculty_id == faculty_id)
    )).unique().scalars().first()
    if dept is None:
        raise NotFoundError("Department not found in your faculty.")

    # Counts
    student_count = (await db.execute(
        select(func.count(Student.id)).where(Student.department_id == dept.id)
    )).scalar() or 0
    course_count = (await db.execute(
        select(func.count(Course.id)).where(Course.department_id == dept.id)
    )).scalar() or 0

    # Avg GPA
    student_rows = (await db.execute(
        select(Student.id, Student.first_name, Student.last_name,
               Student.student_number, Student.enrollment_year)
        .where(Student.department_id == dept.id)
    )).all()
    total_gpa, gpa_count = 0.0, 0
    for sid, _, _, _, _ in student_rows[:200]:
        try:
            total_gpa += (await calculate_gpa(db, sid))["gpa"]
            gpa_count += 1
        except Exception:
            continue
    avg_gpa = round(total_gpa / gpa_count, 2) if gpa_count > 0 else 0.0

    # At-risk per student (attendance < 75% OR total_grade < 60 in any course)
    att_pct_subq = (
        select(
            Attendance.enrollment_id.label("eid"),
            (
                func.sum(case((Attendance.status.in_(["present", "late"]), 1), else_=0))
                * 100.0
                / func.nullif(func.count(), 0)
            ).label("pct"),
        )
        .group_by(Attendance.enrollment_id)
        .subquery()
    )
    enroll_rows = (await db.execute(
        select(StudentEnrollment.student_id, Course.code,
               StudentEnrollment.total_grade, att_pct_subq.c.pct)
        .outerjoin(att_pct_subq, att_pct_subq.c.eid == StudentEnrollment.id)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .join(Student, Student.id == StudentEnrollment.student_id)
        .where(Student.department_id == dept.id)
    )).all()
    reasons_by_student: dict[int, list[str]] = {}
    for sid, code, total, att_pct in enroll_rows:
        bits = []
        if total is not None and float(total) < 60:
            bits.append(f"{code} grade {float(total):.0f}/100")
        if att_pct is not None and float(att_pct) < 75:
            bits.append(f"{code} attendance {float(att_pct):.0f}%")
        if bits:
            reasons_by_student.setdefault(sid, []).extend(bits)

    current_year = date.today().year
    student_by_id = {sid: (fn, ln, num, ey) for sid, fn, ln, num, ey in student_rows}
    at_risk_students = []
    for sid, reasons in reasons_by_student.items():
        if sid not in student_by_id:
            continue
        fn, ln, num, ey = student_by_id[sid]
        yr = max(1, min(5, current_year - ey + 1))
        at_risk_students.append({
            "student_number": num,
            "name": f"{fn} {ln}",
            "year": f"Year {yr}{'+' if yr == 5 else ''}",
            "reasons": "; ".join(reasons[:5]),
            "reason_count": len(reasons),
        })
    at_risk_students.sort(key=lambda r: -r["reason_count"])

    # Professors
    professors = []
    for p in (dept.professors or []):
        fm = p.faculty_member
        professors.append({
            "id": p.id,
            "name": f"{fm.first_name} {fm.last_name}" if fm else "Unknown",
            "title": p.title,
            "specialization": p.specialization,
        })

    return {
        "department": {
            "id": dept.id, "code": dept.code, "name": dept.name,
            "description": dept.description,
        },
        "head": (
            {
                "id": dept.head.id,
                "name": f"{dept.head.first_name} {dept.head.last_name}",
                "title": dept.head.title,
                "term_start": str(dept.head.term_start) if dept.head.term_start else None,
                "term_end": str(dept.head.term_end) if dept.head.term_end else None,
            } if dept.head else None
        ),
        "stats": {
            "professor_count": len(dept.professors or []),
            "student_count": int(student_count),
            "course_count": int(course_count),
            "avg_gpa": avg_gpa,
            "at_risk_count": len(at_risk_students),
        },
        "professors": professors,
        "at_risk_students": at_risk_students,
    }
async def vacate_department_head(
    db: AsyncSession, faculty_id: int, department_id: int
) -> dict:
    """Clear a department's head (set to NULL) AND delete the prior HoD's
    DepartmentHead row so they lose the HoD role and can't log in as HoD
    anymore. Scoped to the dean's faculty."""
    from app.core.exceptions import NotFoundError

    dept = (await db.execute(
        select(Department)
        .where(Department.id == department_id)
        .where(Department.faculty_id == faculty_id)
    )).unique().scalars().first()
    if dept is None:
        raise NotFoundError("Department not found in your faculty.")

    dept.head_of_department_id = None

    # Drop every DepartmentHead row tied to this dept — the former incumbent
    # loses their HoD role entirely (their Professor role, if any, is unaffected).
    prior = (await db.execute(
        select(DepartmentHead).where(DepartmentHead.department_id == department_id)
    )).unique().scalars().all()
    for ph in prior:
        await db.delete(ph)

    await db.commit()
    return {
        "department_id": dept.id,
        "department_name": dept.name,
        "vacated": True,
    }

async def promote_professor_to_head(
    db: AsyncSession, faculty_id: int, department_id: int, professor_id: int
) -> dict:
    """Promote an existing professor in this department to its HoD.
    Reuses an existing DepartmentHead row if the professor already has one
    (because FacultyMember→DepartmentHead is a 1:1 link)."""
    from datetime import date
    from app.core.exceptions import BadRequestError, NotFoundError

    dept = (await db.execute(
        select(Department)
        .where(Department.id == department_id)
        .where(Department.faculty_id == faculty_id)
    )).unique().scalars().first()
    if dept is None:
        raise NotFoundError("Department not found in your faculty.")

    prof = (await db.execute(
        select(Professor).where(Professor.id == professor_id)
    )).unique().scalars().first()
    if prof is None:
        raise NotFoundError("Professor not found.")
    # Prof must be somewhere in this faculty. If they're in another dept of
    # the same faculty, move them into the target dept as part of promotion.
    old_dept = (await db.execute(
        select(Department).where(Department.id == prof.department_id)
    )).unique().scalar_one_or_none()
    if old_dept is None or old_dept.faculty_id != faculty_id:
        raise BadRequestError(
            detail="Professor must be in your faculty to be promoted."
        )
    if prof.department_id != department_id:
        prof.department_id = department_id

    # Re-use existing DepartmentHead if this faculty member already has one,
    # otherwise create a new row.
    existing = (await db.execute(
        select(DepartmentHead).where(
            DepartmentHead.faculty_member_id == prof.faculty_member_id
        )
    )).unique().scalars().first()

    today = date.today()
    if existing is not None:
        existing.department_id = department_id
        existing.term_start = today
        existing.term_end = None
        dept_head_id = existing.id
    else:
        new_head = DepartmentHead(
            faculty_member_id=prof.faculty_member_id,
            department_id=department_id,
            title="Department Head",
            appointment_date=today,
            term_start=today,
            term_end=None,
        )
        db.add(new_head)
        await db.flush()
        dept_head_id = new_head.id

    # Clear any other dept currently pointing at this dept_head (an HoD can
    # only lead one dept at a time).
    other_depts = (await db.execute(
        select(Department)
        .where(Department.head_of_department_id == dept_head_id)
        .where(Department.id != department_id)
    )).unique().scalars().all()
    for od in other_depts:
        od.head_of_department_id = None

    # Delete any OTHER DepartmentHead row that was previously attached to
    # this dept — the prior incumbent loses their HoD role, and we don't
    # leave orphan rows behind.
    prior = (await db.execute(
        select(DepartmentHead)
        .where(DepartmentHead.department_id == department_id)
        .where(DepartmentHead.id != dept_head_id)
    )).unique().scalars().all()
    for ph in prior:
        await db.delete(ph)

    dept.head_of_department_id = dept_head_id
    await db.commit()

    return {
        "department_id": dept.id,
        "department_name": dept.name,
        "department_head_id": dept_head_id,
        "promoted_professor_id": prof.id,
    }
async def get_faculty_schedule(db: AsyncSession, faculty_id: int) -> dict:
    """Every class scheduled this semester across the dean's faculty."""
    from app.models.course_section import CourseSection
    from app.models.faculty_member import FacultyMember
    from app.models.schedule import Schedule
    from app.models.semester import Semester

    from app.models.course import Course

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    if current_sem is None:
        return {"semester": None, "schedule": []}

    rows = (await db.execute(
        select(Schedule, CourseSection, Course, Department)
        .join(CourseSection, CourseSection.id == Schedule.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .join(Department, Department.id == Course.department_id)
        .where(CourseSection.semester_id == current_sem.id)
        .where(Department.faculty_id == faculty_id)
        .order_by(Schedule.day_of_week, Schedule.start_time)
    )).unique().all()

    prof_ids = {
        (cs.instructor_id or course.instructor_id)
        for _, cs, course, _ in rows
        if cs.instructor_id or course.instructor_id
    }
    instructor_map: dict[int, dict] = {}
    if prof_ids:
        prof_rows = (await db.execute(
            select(Professor.id, FacultyMember.first_name, FacultyMember.last_name)
            .join(FacultyMember, FacultyMember.id == Professor.faculty_member_id)
            .where(Professor.id.in_(prof_ids))
        )).all()
        for pid, fn, ln in prof_rows:
            instructor_map[pid] = {"id": pid, "name": f"{fn} {ln}"}

    entries = []
    for sched, cs, course, dept in rows:
        inst_id = cs.instructor_id or course.instructor_id
        inst = instructor_map.get(inst_id) if inst_id else None
        entries.append({
            "schedule_id": sched.id,
            "course_id": course.id,
            "course_code": course.code,
            "course_name": course.name,
            "section_id": cs.id,
            "section_code": cs.section_code,
            "department_id": dept.id,
            "department_code": dept.code,
            "instructor_id": inst["id"] if inst else None,
            "instructor_name": inst["name"] if inst else None,
            "day_of_week": sched.day_of_week,
            "start_time": str(sched.start_time),
            "end_time": str(sched.end_time),
            "room": sched.room,
            "building": sched.building,
        })

    return {"semester": current_sem.name, "schedule": entries}

async def get_faculty_exams(
    db: AsyncSession,
    faculty_id: int,
    when: str = "all",
    course_code: str | None = None,
    department_code: str | None = None,
    exam_type: str | None = None,
) -> list[dict]:
    """All exams across departments in the dean's faculty."""
    from datetime import date
    from app.models.course_section import CourseSection
    from app.models.exam import Exam
    from app.models.semester import Semester
    from app.models.course import Course

    q = (
        select(Exam, CourseSection, Course, Semester, Department)
        .join(CourseSection, CourseSection.id == Exam.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .join(Department, Department.id == Course.department_id)
        .join(Semester, Semester.id == CourseSection.semester_id)
        .where(Department.faculty_id == faculty_id)
        .order_by(Exam.exam_date, Exam.start_time)
    )
    if course_code:
        q = q.where(Course.code.ilike(course_code.strip()))
    if department_code:
        q = q.where(Department.code.ilike(department_code.strip()))
    if exam_type:
        q = q.where(Exam.exam_type == exam_type.strip().lower())

    today = date.today()
    if when == "upcoming":
        q = q.where(Exam.exam_date >= today)
    elif when == "past":
        q = q.where(Exam.exam_date < today)

    rows = (await db.execute(q)).unique().all()
    return [
        {
            "id": exam.id,
            "exam_type": exam.exam_type,
            "exam_date": exam.exam_date.isoformat(),
            "start_time": str(exam.start_time),
            "end_time": str(exam.end_time),
            "location": exam.location,
            "section_id": cs.id,
            "section_code": cs.section_code,
            "enrolled_count": cs.enrolled_count,
            "course_id": course.id,
            "course_code": course.code,
            "course_name": course.name,
            "department_id": dept.id,
            "department_code": dept.code,
            "semester": sem.name,
            "is_upcoming": exam.exam_date >= today,
        }
        for exam, cs, course, sem, dept in rows
    ]
