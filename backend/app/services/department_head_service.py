"""Department Head service layer."""

from sqlalchemy import case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError
from app.models.course import Course
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.enums import EnrollmentStatus
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.services.student_service import calculate_gpa


async def get_department_head_by_user_id(
    db: AsyncSession, user_id: int
) -> DepartmentHead:
    """Get department head by user ID (joined via shared faculty_member row)."""
    result = await db.execute(
        select(DepartmentHead)
        .join(FacultyMember, DepartmentHead.faculty_member_id == FacultyMember.id)
        .options(selectinload(DepartmentHead.department))
        .where(FacultyMember.user_id == user_id)
    )
    dept_head = result.scalar_one_or_none()
    if not dept_head:
        raise NotFoundError("Department head profile not found")
    return dept_head


async def get_department_statistics(
    db: AsyncSession, department_id: int
) -> dict:
    """Get statistics for a department."""
    # Count professors
    prof_count = await db.execute(
        select(func.count(Professor.id)).where(
            Professor.department_id == department_id
        )
    )
    professor_count = prof_count.scalar() or 0

    # Count students
    student_count = await db.execute(
        select(func.count(Student.id)).where(
            Student.department_id == department_id
        )
    )
    student_count_result = student_count.scalar() or 0

    # Count courses
    course_count = await db.execute(
        select(func.count(Course.id)).where(
            Course.department_id == department_id
        )
    )
    course_count_result = course_count.scalar() or 0

    # Calculate average GPA for department students
    from app.models.enrollment import StudentEnrollment

    enrolled_students = await db.execute(
        select(Student.id).where(Student.department_id == department_id)
    )
    student_ids = [s[0] for s in enrolled_students.all()]

    total_gpa = 0.0
    gpa_count = 0
    for student_id in student_ids:
        try:
            gpa_info = await calculate_gpa(db, student_id)
            total_gpa += gpa_info["gpa"]
            gpa_count += 1
        except Exception:
            continue

    avg_gpa = total_gpa / gpa_count if gpa_count > 0 else 0.0

    # Count currently enrolled rows. Path is enrollment -> course_section ->
    # course, because StudentEnrollment now points at a section (not directly
    # at a course).
    from app.models.course_section import CourseSection
    enrollment_count = await db.execute(
        select(func.count(StudentEnrollment.id))
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(StudentEnrollment.status == EnrollmentStatus.ENROLLED.value)
        .where(Course.department_id == department_id)
    )
    enrollment_count_result = enrollment_count.scalar() or 0

    return {
        "professor_count": professor_count,
        "student_count": student_count_result,
        "course_count": course_count_result,
        "average_gpa": round(avg_gpa, 2),
        "current_enrollment_count": enrollment_count_result,
    }


async def get_department_professors(
    db: AsyncSession, department_id: int
) -> list[dict]:
    """Get all professors in a department."""
    result = await db.execute(
        select(Professor)
        .options(selectinload(Professor.department))
        .where(Professor.department_id == department_id)
    )
    professors = list(result.scalars().all())

    return [
        {
            "id": p.id,
            "employee_id": p.employee_id,
            "first_name": p.first_name,
            "last_name": p.last_name,
            "title": p.title,
            "specialization": p.specialization,
            "email": p.user.email if p.user else None,
        }
        for p in professors
    ]

async def get_department_courses(
    db: AsyncSession, department_id: int
) -> list[dict]:
    """All courses in the department, enriched with enrolment + pass rate + avg grade."""
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment
    from app.models.semester import Semester

    result = await db.execute(
        select(Course)
        .options(selectinload(Course.instructor))
        .where(Course.department_id == department_id)
    )
    courses = list(result.unique().scalars().all())

    # One pass over completed enrollments → per-course pass rate + avg grade.
    completed_rows = (await db.execute(
        select(
            Course.id,
            func.count(StudentEnrollment.id).label("n"),
            func.sum(case((StudentEnrollment.grade != "F", 1), else_=0)).label("passed"),
            func.avg(StudentEnrollment.total_grade).label("avg_grade"),
        )
        .join(CourseSection, CourseSection.course_id == Course.id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(Course.department_id == department_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.isnot(None))
        .group_by(Course.id)
    )).all()
    completed_map: dict[int, dict] = {
        cid: {
            "n": int(n or 0),
            "passed": int(passed or 0),
            "avg_grade": float(avg) if avg is not None else None,
        }
        for cid, n, passed, avg in completed_rows
    }

    # Current-semester enrolment per course.
    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    current_map: dict[int, int] = {}
    if current_sem is not None:
        cur_rows = (await db.execute(
            select(Course.id, func.count(StudentEnrollment.id))
            .join(CourseSection, CourseSection.course_id == Course.id)
            .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
            .where(Course.department_id == department_id)
            .where(CourseSection.semester_id == current_sem.id)
            .group_by(Course.id)
        )).all()
        current_map = {cid: int(n) for cid, n in cur_rows}

    return [
        {
            "id": c.id,
            "code": c.code,
            "name": c.name,
            "credits": c.credits,
            "description": c.description,
            "offered_seasons": [s.season for s in (c.offered_seasons or [])],
            "instructor": (
                f"{c.instructor.first_name} {c.instructor.last_name}"
                if c.instructor else None
            ),
            "instructor_id": c.instructor_id,
            "is_active": c.is_active,
            "current_enrollment": current_map.get(c.id, 0),
            "completed_count": completed_map.get(c.id, {}).get("n", 0),
            "pass_rate": (
                round(completed_map[c.id]["passed"] / completed_map[c.id]["n"] * 100, 1)
                if completed_map.get(c.id, {}).get("n", 0) > 0 else None
            ),
            "avg_grade": (
                round(completed_map[c.id]["avg_grade"], 1)
                if completed_map.get(c.id, {}).get("avg_grade") is not None else None
            ),
        }
        for c in courses
    ]


async def get_course_detail_for_hod(
    db: AsyncSession, department_id: int, course_id: int
) -> dict:
    """Course profile + sections + roster + stats for one course in this dept."""
    from app.models.attendance import Attendance
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment
    from app.models.faculty_member import FacultyMember
    from app.models.schedule import Schedule
    from app.models.semester import Semester
    from app.models.student import Student
    from datetime import date

    course = (await db.execute(
        select(Course)
        .options(
            selectinload(Course.department),
            selectinload(Course.instructor).selectinload(Professor.faculty_member),
        )
        .where(Course.id == course_id)
        .where(Course.department_id == department_id)
    )).unique().scalars().first()
    if course is None:
        raise NotFoundError("Course not found in your department.")

    # Instructor info from the prof's FacultyMember row (hybrid props don't query).
    instructor = None
    if course.instructor and course.instructor.faculty_member:
        fm = course.instructor.faculty_member
        instructor = {
            "id": course.instructor.id,
            "name": f"{fm.first_name} {fm.last_name}",
            "title": course.instructor.title,
            "specialization": course.instructor.specialization,
        }

    # Current semester sections + their schedules.
    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    sections: list[dict] = []
    if current_sem is not None:
        section_rows = (await db.execute(
            select(CourseSection)
            .options(selectinload(CourseSection.instructor).selectinload(Professor.faculty_member))
            .where(CourseSection.course_id == course_id)
            .where(CourseSection.semester_id == current_sem.id)
        )).unique().scalars().all()
        for cs in section_rows:
            sched = (await db.execute(
                select(Schedule).where(Schedule.section_id == cs.id)
                .order_by(Schedule.day_of_week, Schedule.start_time)
            )).unique().scalars().all()
            sec_inst_name = None
            if cs.instructor and cs.instructor.faculty_member:
                fm = cs.instructor.faculty_member
                sec_inst_name = f"{fm.first_name} {fm.last_name}"
            sections.append({
                "section_id": cs.id,
                "section_code": cs.section_code,
                "instructor_name": sec_inst_name,
                "capacity": cs.capacity,
                "enrolled_count": cs.enrolled_count,
                "schedule": [
                    {
                        "day_of_week": s.day_of_week,
                        "start_time": str(s.start_time),
                        "end_time": str(s.end_time),
                        "room": s.room,
                        "building": s.building,
                    }
                    for s in sched
                ],
            })

    # Roster — current semester only. Computes attendance % and at-risk inline.
    roster: list[dict] = []
    current_year = date.today().year
    if current_sem is not None:
        roster_rows = (await db.execute(
            select(StudentEnrollment, Student, CourseSection)
            .join(Student, Student.id == StudentEnrollment.student_id)
            .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
            .where(CourseSection.course_id == course_id)
            .where(CourseSection.semester_id == current_sem.id)
        )).unique().all()
        for enr, st, cs in roster_rows:
            att_recs = (await db.execute(
                select(Attendance.status).where(Attendance.enrollment_id == enr.id)
            )).all()
            att_pct = None
            if att_recs:
                attended = sum(1 for (s,) in att_recs if s in ("present", "late"))
                att_pct = round(attended / len(att_recs) * 100, 1)
            total = float(enr.total_grade) if enr.total_grade is not None else None
            at_risk = (total is not None and total < 60) or (att_pct is not None and att_pct < 75)
            year_level = max(1, min(5, current_year - st.enrollment_year + 1))
            roster.append({
                "student_id": st.id,
                "student_number": st.student_number,
                "first_name": st.first_name,
                "last_name": st.last_name,
                "year_level": year_level,
                "section_code": cs.section_code,
                "total_grade": total,
                "grade_letter": enr.grade,
                "attendance_pct": att_pct,
                "at_risk": at_risk,
            })

    # Lifetime pass rate + avg grade for this course (across all semesters).
    completed_row = (await db.execute(
        select(
            func.count(StudentEnrollment.id),
            func.sum(case((StudentEnrollment.grade != "F", 1), else_=0)),
            func.avg(StudentEnrollment.total_grade),
        )
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .where(CourseSection.course_id == course_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.isnot(None))
    )).first()
    completed_n = int(completed_row[0] or 0) if completed_row else 0
    passed_n   = int(completed_row[1] or 0) if completed_row else 0
    avg_grade  = float(completed_row[2]) if (completed_row and completed_row[2] is not None) else None

    return {
        "id": course.id,
        "code": course.code,
        "name": course.name,
        "description": course.description,
        "credits": course.credits,
        "is_active": course.is_active,
        "offered_seasons": [s.season for s in (course.offered_seasons or [])],
        "department": {
            "id": course.department.id,
            "name": course.department.name,
            "code": course.department.code,
        } if course.department else None,
        "instructor": instructor,
        "semester": current_sem.name if current_sem else None,
        "sections": sections,
        "roster": roster,
        "stats": {
            "completed_count": completed_n,
            "pass_rate": round(passed_n / completed_n * 100, 1) if completed_n > 0 else None,
            "avg_grade": round(avg_grade, 1) if avg_grade is not None else None,
            "at_risk_count": sum(1 for r in roster if r["at_risk"]),
        },
    }



async def get_department_students(
    db: AsyncSession, department_id: int
) -> list[dict]:
    """Department students with year-level and at-risk computed."""
    from datetime import date
    from app.models.attendance import Attendance
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment

    current_year = date.today().year

    result = await db.execute(
        select(Student)
        .options(selectinload(Student.department))
        .where(Student.department_id == department_id)
    )
    # .unique() needed because Student has eager-loaded collections elsewhere
    # in the model — without it, SQLAlchemy refuses to materialize the rows.
    students = list(result.unique().scalars().all())

    # Bulk at-risk computation: a student is at-risk if any enrollment of theirs
    # has attendance < 75% OR total grade < 60. Single SQL pass via subquery.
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
        .where(Student.department_id == department_id)
    )).all()
    at_risk_set: set[int] = set()
    for sid, total_grade, att_pct in risk_rows:
        grade_risk = total_grade is not None and float(total_grade) < 60
        att_risk  = att_pct      is not None and float(att_pct)     < 75
        if grade_risk or att_risk:
            at_risk_set.add(sid)

    students_data = []
    for s in students:
        gpa_info = await calculate_gpa(db, s.id)
        year_level = max(1, min(5, current_year - s.enrollment_year + 1))
        status = s.academic_status.value if hasattr(s.academic_status, "value") else s.academic_status
        students_data.append({
            "id": s.id,
            "student_number": s.student_number,
            "first_name": s.first_name,
            "last_name": s.last_name,
            "enrollment_year": s.enrollment_year,
            "year_level": year_level,
            "gpa": gpa_info["gpa"],
            "credits_earned": gpa_info["total_credits_earned"],
            "at_risk": s.id in at_risk_set,
            "academic_status": status,
        })
    return students_data



async def get_professor_detail(
    db: AsyncSession, department_id: int, professor_id: int
) -> dict:
    """Detailed profile + schedule + sections + stats for one professor.
    Scoped — raises NotFoundError if the prof is not in this department."""
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment
    from app.models.semester import Semester
    from app.models.faculty_member import FacultyMember
    from app.services.professor_service import get_professor_schedule
    from app.services.student_service import GRADE_POINTS

    prof = (await db.execute(
        select(Professor)
        .options(
            selectinload(Professor.faculty_member).selectinload(FacultyMember.user),
            selectinload(Professor.department),
        )
        .where(Professor.id == professor_id)
        .where(Professor.department_id == department_id)
    )).unique().scalars().first()
    if prof is None:
        raise NotFoundError("Professor not found in your department.")

    fm = prof.faculty_member
    schedule = await get_professor_schedule(db, professor_id)

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()

    sections = []
    student_count = 0
    if current_sem is not None:
        section_rows = (await db.execute(
            select(CourseSection, Course)
            .join(Course, Course.id == CourseSection.course_id)
            .where(CourseSection.semester_id == current_sem.id)
            .where(or_(
                CourseSection.instructor_id == professor_id,
                Course.instructor_id == professor_id,
            ))
        )).unique().all()
        for cs, c in section_rows:
            sections.append({
                "section_id": cs.id,
                "section_code": cs.section_code,
                "course_code": c.code,
                "course_name": c.name,
                "credits": c.credits,
                "enrolled_count": cs.enrolled_count,
            })
        student_count = (await db.execute(
            select(func.count(func.distinct(StudentEnrollment.student_id)))
            .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
            .where(CourseSection.semester_id == current_sem.id)
            .where(or_(
                CourseSection.instructor_id == professor_id,
                # also catch sections whose course points at this prof
                CourseSection.course_id.in_(
                    select(Course.id).where(Course.instructor_id == professor_id)
                ),
            ))
            .where(StudentEnrollment.status.in_(("enrolled", "in_progress")))
        )).scalar() or 0

    grade_rows = (await db.execute(
        select(StudentEnrollment.grade)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .where(or_(
            CourseSection.instructor_id == professor_id,
            CourseSection.course_id.in_(
                select(Course.id).where(Course.instructor_id == professor_id)
            ),
        ))
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.isnot(None))
    )).all()
    total_pts = 0.0
    grades_count = 0
    for (gl,) in grade_rows:
        pts = GRADE_POINTS.get(gl)
        if pts is None:
            continue
        total_pts += pts
        grades_count += 1
    avg_gpa = round(total_pts / grades_count, 2) if grades_count > 0 else None

    return {
        "id": prof.id,
        "employee_id": prof.employee_id,
        "first_name": fm.first_name if fm else None,
        "last_name": fm.last_name if fm else None,
        "title": prof.title,
        "specialization": prof.specialization,
        "office_location": prof.office_location,
        "email": fm.user.email if (fm and fm.user) else None,
        "department": {
            "id": prof.department.id,
            "name": prof.department.name,
            "code": prof.department.code,
        } if prof.department else None,
        "semester": current_sem.name if current_sem else None,
        "schedule": schedule,
        "sections": sections,
        "stats": {
            "avg_gpa_assigned": avg_gpa,
            "grades_count": grades_count,
            "current_students": int(student_count),
        },
    }


async def get_student_detail_for_hod(
    db: AsyncSession, department_id: int, student_id: int
) -> dict:
    """Profile + transcript + at-risk reasons for one student in this dept."""
    from datetime import date
    from app.models.attendance import Attendance
    from app.models.course_section import CourseSection
    from app.models.enrollment import StudentEnrollment
    from app.models.user import User
    from app.services.student_service import get_student_transcript

    student = (await db.execute(
        select(Student)
        .options(selectinload(Student.department))
        .where(Student.id == student_id)
        .where(Student.department_id == department_id)
    )).unique().scalars().first()
    if student is None:
        raise NotFoundError("Student not found in your department.")

    user_email: str | None = None
    if student.user_id:
        user_email = (await db.execute(
            select(User.email).where(User.id == student.user_id)
        )).scalar_one_or_none()

    transcript = await get_student_transcript(db, student_id)

    # At-risk reasons — per-enrollment grade + attendance check, ignoring
    # enrollments with no signal yet (None grade AND no attendance recorded).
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
        select(
            Course.code,
            Course.name,
            StudentEnrollment.total_grade,
            att_pct_subq.c.pct,
        )
        .outerjoin(att_pct_subq, att_pct_subq.c.eid == StudentEnrollment.id)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(StudentEnrollment.student_id == student_id)
    )).all()

    reasons: list[dict] = []
    for code, name, total_grade, att_pct in risk_rows:
        bits = []
        if total_grade is not None and float(total_grade) < 60:
            bits.append(f"grade {float(total_grade):.0f}/100")
        if att_pct is not None and float(att_pct) < 75:
            bits.append(f"attendance {float(att_pct):.0f}%")
        if bits:
            reasons.append({
                "course_code": code,
                "course_name": name,
                "reason": " · ".join(bits),
            })

    current_year = date.today().year
    year_level = max(1, min(5, current_year - student.enrollment_year + 1))
    status = (
        student.academic_status.value
        if hasattr(student.academic_status, "value")
        else student.academic_status
    )

    return {
        "id": student.id,
        "student_number": student.student_number,
        "first_name": student.first_name,
        "last_name": student.last_name,
        "email": user_email,
        "enrollment_year": student.enrollment_year,
        "year_level": year_level,
        "academic_status": status,
        "department": {
            "id": student.department.id,
            "name": student.department.name,
            "code": student.department.code,
        } if student.department else None,
        "transcript": transcript,
        "at_risk": len(reasons) > 0,
        "at_risk_reasons": reasons,
    }


async def create_department_announcement(
    db: AsyncSession,
    department_id: int,
    title: str,
    content: str,
    priority: str = "normal",
) -> dict:
    """Create a department-level announcement."""
    from app.models.announcement import Announcement

    announcement = Announcement(
        title=title,
        content=content,
        department_id=department_id,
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
async def get_department_analytics(
    db: AsyncSession, department_id: int
) -> dict:
    """Overview analytics for the HoD page: dept-wide GPA + top courses +
    per-year GPA distribution + per-year at-risk counts."""
    from datetime import date
    from app.models.attendance import Attendance
    from app.models.enrollment import StudentEnrollment
    from app.models.course_section import CourseSection
    from app.services.student_service import calculate_gpa

    current_year = date.today().year

    # Load (id, enrollment_year) for every student in the department once;
    # reused for both dept-wide and per-year breakdowns.
    student_rows = (await db.execute(
        select(Student.id, Student.enrollment_year)
        .where(Student.department_id == department_id)
    )).all()
    students = [(sid, ey) for sid, ey in student_rows]

    def _year_of(enroll_year: int | None) -> int | None:
        """Map enrollment_year → Year 1..5 (Year 5 absorbs anything beyond)."""
        if enroll_year is None:
            return None
        return max(1, min(5, current_year - enroll_year + 1))

    # ── Dept-wide GPA distribution + per-year GPA distribution (same pass)
    buckets = {"A": 0, "B": 0, "C": 0, "D": 0, "F": 0}
    gpa_by_year = {
        y: {"year": y, "A": 0, "B": 0, "C": 0, "D": 0, "F": 0}
        for y in range(1, 6)
    }

    for sid, ey in students:
        try:
            gpa = (await calculate_gpa(db, sid))["gpa"]
        except Exception:
            continue
        if   gpa >= 3.7: letter = "A"
        elif gpa >= 2.7: letter = "B"
        elif gpa >= 1.7: letter = "C"
        elif gpa >= 0.7: letter = "D"
        else:            letter = "F"
        buckets[letter] += 1
        y = _year_of(ey)
        if y is not None:
            gpa_by_year[y][letter] += 1

    gpa_distribution = [{"bucket": k, "count": v} for k, v in buckets.items()]
    gpa_by_year_list = [gpa_by_year[y] for y in range(1, 6)]

    # ── Top courses by current-semester enrolment
    enrolment_rows = await db.execute(
        select(
            Course.code,
            Course.name,
            func.count(StudentEnrollment.id).label("count"),
        )
        .join(CourseSection, CourseSection.course_id == Course.id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(Course.department_id == department_id)
        .where(StudentEnrollment.status == EnrollmentStatus.ENROLLED.value)
        .group_by(Course.id, Course.code, Course.name)
        .order_by(func.count(StudentEnrollment.id).desc())
        .limit(7)
    )
    enrollment_per_course = [
        {"code": r[0], "name": r[1], "count": r[2]}
        for r in enrolment_rows.all()
    ]

    # ── At-risk by year: a student is at-risk if ANY enrollment of theirs
    # has attendance < 75% OR total_grade < 60. Single SQL pass:
    # pre-aggregate attendance % per enrollment via a subquery, then join.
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
            StudentEnrollment.student_id,
            StudentEnrollment.total_grade,
            att_pct_subq.c.pct,
        )
        .outerjoin(att_pct_subq, att_pct_subq.c.eid == StudentEnrollment.id)
        .join(Student, Student.id == StudentEnrollment.student_id)
        .where(Student.department_id == department_id)
    )).all()

    at_risk_students: set[int] = set()
    for student_id, total_grade, att_pct in enroll_rows:
        grade_risk = total_grade is not None and float(total_grade) < 60
        att_risk = att_pct is not None and float(att_pct) < 75
        if grade_risk or att_risk:
            at_risk_students.add(student_id)

    sid_to_year = {sid: _year_of(ey) for sid, ey in students}
    at_risk_counts = {y: 0 for y in range(1, 6)}
    for sid in at_risk_students:
        y = sid_to_year.get(sid)
        if y is not None:
            at_risk_counts[y] += 1
    at_risk_by_year = [
        {"year": y, "count": at_risk_counts[y]} for y in range(1, 6)
    ]

    # ── Per-year per-season grade distribution.
    # For each completed enrollment, take the first letter of its grade
    # (A-/A+/B+ etc. all collapse to A/B/...) and bucket by cohort year + semester season.
    from app.models.semester import Semester
    gpa_by_year_season = {
        y: {
            "year": y,
            "fall":   {"A": 0, "B": 0, "C": 0, "D": 0, "F": 0},
            "spring": {"A": 0, "B": 0, "C": 0, "D": 0, "F": 0},
        }
        for y in range(1, 6)
    }
    season_rows = (await db.execute(
        select(
            Student.enrollment_year,
            StudentEnrollment.grade,
            Semester.type,
        )
        .join(Student, Student.id == StudentEnrollment.student_id)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Semester, Semester.id == CourseSection.semester_id)
        .where(Student.department_id == department_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.isnot(None))
    )).all()

    for enroll_year, grade_letter, sem_type in season_rows:
        y = _year_of(enroll_year)
        if y is None:
            continue
        if not grade_letter or grade_letter[0] not in ("A", "B", "C", "D", "F"):
            continue
        letter = grade_letter[0]
        if sem_type == "Fall":
            gpa_by_year_season[y]["fall"][letter] += 1
        elif sem_type == "Spring":
            gpa_by_year_season[y]["spring"][letter] += 1

    gpa_by_year_season_list = [gpa_by_year_season[y] for y in range(1, 6)]

    # ── Pass rate per course (lowest first — most actionable).
    # Pass = completed enrollment whose grade letter is not 'F'.
    pass_rows = (await db.execute(
        select(
            Course.code,
            Course.name,
            func.count(StudentEnrollment.id).label("total"),
            func.sum(case((StudentEnrollment.grade != "F", 1), else_=0)).label("passed"),
        )
        .join(CourseSection, CourseSection.course_id == Course.id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(Course.department_id == department_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.isnot(None))
        .group_by(Course.id, Course.code, Course.name)
        .having(func.count(StudentEnrollment.id) > 0)
    )).all()
    pass_rate_per_course = sorted(
        [
            {
                "code": code,
                "name": name,
                "total": int(total),
                "passed": int(passed or 0),
                "pass_rate": round((float(passed or 0) / total) * 100, 1) if total else 0.0,
            }
            for code, name, total, passed in pass_rows
        ],
        key=lambda r: r["pass_rate"],
    )[:8]

    # ── Avg GPA per professor (computed from grades they've assigned).
    # Professor.first_name/last_name are hybrid properties on FacultyMember,
    # not queryable in a SELECT — join FacultyMember and pick its columns.
    from app.models.faculty_member import FacultyMember
    from app.services.student_service import GRADE_POINTS
    prof_grade_rows = (await db.execute(
        select(
            Professor.id,
            FacultyMember.first_name,
            FacultyMember.last_name,
            StudentEnrollment.grade,
        )
        .join(FacultyMember, FacultyMember.id == Professor.faculty_member_id)
        .join(CourseSection, CourseSection.instructor_id == Professor.id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(Professor.department_id == department_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.isnot(None))
    )).all()

    per_prof: dict[int, dict] = {}
    for pid, fn, ln, grade_letter in prof_grade_rows:
        pts = GRADE_POINTS.get(grade_letter)
        if pts is None:
            continue
        bucket = per_prof.setdefault(pid, {
            "professor_id": pid,
            "name": f"{fn} {ln}",
            "_sum": 0.0,
            "count": 0,
        })
        bucket["_sum"] += pts
        bucket["count"] += 1
    gpa_per_professor = sorted(
        [
            {
                "professor_id": p["professor_id"],
                "name": p["name"],
                "count": p["count"],
                "avg_gpa": round(p["_sum"] / p["count"], 2) if p["count"] else 0.0,
            }
            for p in per_prof.values()
        ],
        key=lambda r: r["avg_gpa"],
        reverse=True,
    )

    return {
        "gpa_distribution": gpa_distribution,
        "enrollment_per_course": enrollment_per_course,
        "gpa_by_year": gpa_by_year_list,
        "gpa_by_year_season": gpa_by_year_season_list,
        "at_risk_by_year": at_risk_by_year,
        "pass_rate_per_course": pass_rate_per_course,
        "gpa_per_professor": gpa_per_professor,
    }
async def get_department_schedule(
    db: AsyncSession, department_id: int
) -> dict:
    """Every class in the department this semester, flat — for a weekly view."""
    from app.models.course_section import CourseSection
    from app.models.faculty_member import FacultyMember
    from app.models.schedule import Schedule
    from app.models.semester import Semester

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    if current_sem is None:
        return {"semester": None, "schedule": []}

    # Section instructor takes precedence over course-level instructor for
    # display purposes — that's "who is actually walking into the room".
    rows = (await db.execute(
        select(Schedule, CourseSection, Course)
        .join(CourseSection, CourseSection.id == Schedule.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(CourseSection.semester_id == current_sem.id)
        .where(Course.department_id == department_id)
        .order_by(Schedule.day_of_week, Schedule.start_time)
    )).unique().all()

    # Pre-load instructor names in one go (avoid N+1).
    prof_ids = {
        (cs.instructor_id or course.instructor_id)
        for _, cs, course in rows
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
    for sched, cs, course in rows:
        inst_id = cs.instructor_id or course.instructor_id
        inst = instructor_map.get(inst_id) if inst_id else None
        entries.append({
            "schedule_id": sched.id,
            "course_id": course.id,
            "course_code": course.code,
            "course_name": course.name,
            "section_id": cs.id,
            "section_code": cs.section_code,
            "instructor_id": inst["id"] if inst else None,
            "instructor_name": inst["name"] if inst else None,
            "day_of_week": sched.day_of_week,
            "start_time": str(sched.start_time),
            "end_time": str(sched.end_time),
            "room": sched.room,
            "building": sched.building,
        })

    return {
        "semester": current_sem.name,
        "schedule": entries,
    }
async def get_department_exams(
    db: AsyncSession,
    department_id: int,
    when: str = "all",
    course_code: str | None = None,
    exam_type: str | None = None,
) -> list[dict]:
    """All exams scheduled for courses in this department.
    Filters: when='upcoming'|'past'|'all', course_code (case-insensitive), exam_type."""
    from datetime import date
    from app.models.course_section import CourseSection
    from app.models.exam import Exam
    from app.models.semester import Semester

    query = (
        select(Exam, CourseSection, Course, Semester)
        .join(CourseSection, CourseSection.id == Exam.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .join(Semester, Semester.id == CourseSection.semester_id)
        .where(Course.department_id == department_id)
        .order_by(Exam.exam_date, Exam.start_time)
    )
    if course_code:
        query = query.where(Course.code.ilike(course_code.strip()))
    if exam_type:
        query = query.where(Exam.exam_type == exam_type.strip().lower())
    today = date.today()
    if when == "upcoming":
        query = query.where(Exam.exam_date >= today)
    elif when == "past":
        query = query.where(Exam.exam_date < today)

    rows = (await db.execute(query)).unique().all()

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
            "semester": sem.name,
            "is_upcoming": exam.exam_date >= today,
        }
        for exam, cs, course, sem in rows
    ]
