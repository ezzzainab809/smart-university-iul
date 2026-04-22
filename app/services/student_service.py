from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.course import Course
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.models.enrollment import StudentEnrollment
from app.models.financial import FinancialRecord
from app.models.schedule import Schedule
from app.models.student import Student

GRADE_POINTS = {
    "A+": 4.0, "A": 4.0, "A-": 3.7,
    "B+": 3.3, "B": 3.0, "B-": 2.7,
    "C+": 2.3, "C": 2.0, "C-": 1.7,
    "D+": 1.3, "D": 1.0, "D-": 0.7,
    "F": 0.0,
}


async def get_student_by_user_id(db: AsyncSession, user_id: int) -> Student:
    result = await db.execute(select(Student).where(Student.user_id == user_id))
    student = result.scalar_one_or_none()
    if not student:
        raise NotFoundError("Student profile not found")
    return student


async def get_enrolled_courses(
    db: AsyncSession, student_id: int, semester: str | None = None
) -> list[StudentEnrollment]:
    query = select(StudentEnrollment).where(
        StudentEnrollment.student_id == student_id,
        StudentEnrollment.status == "enrolled",
    )
    if semester:
        query = query.where(StudentEnrollment.semester == semester)
    query = query.order_by(StudentEnrollment.enrolled_at.desc())
    result = await db.execute(query)
    return list(result.scalars().all())


async def calculate_gpa(db: AsyncSession, student_id: int) -> dict:
    enrollments = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade != None)
    )
    enrollments = list(enrollments.scalars().all())

    total_points = 0.0
    total_credits = 0
    total_credits_attempted = 0

    for enrollment in enrollments:
        course = await db.execute(
            select(Course).where(Course.id == enrollment.course_id)
        )
        course = course.scalar_one_or_none()
        if not course:
            continue

        grade_point = GRADE_POINTS.get(enrollment.grade, 0.0)
        total_points += grade_point * course.credits
        total_credits_attempted += course.credits
        if enrollment.grade != "F":
            total_credits += course.credits

    gpa = total_points / total_credits_attempted if total_credits_attempted > 0 else 0.0

    return {
        "gpa": round(gpa, 2),
        "total_credits_earned": total_credits,
        "total_credits_attempted": total_credits_attempted,
    }


async def get_degree_progress(db: AsyncSession, student_id: int) -> dict:
    student = await db.execute(select(Student).where(Student.id == student_id))
    student = student.scalar_one_or_none()
    if not student or not student.degree_plan_id:
        raise NotFoundError("No degree plan assigned")

    plan = await db.execute(
        select(DegreePlan).where(DegreePlan.id == student.degree_plan_id)
    )
    plan = plan.scalar_one_or_none()
    if not plan:
        raise NotFoundError("Degree plan not found")

    plan_courses = await db.execute(
        select(DegreePlanCourse).where(
            DegreePlanCourse.degree_plan_id == plan.id
        )
    )
    plan_courses = list(plan_courses.scalars().all())

    completed_enrollments = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade != "F")
    )
    completed_ids = {e.course_id for e in completed_enrollments.scalars().all()}

    credits_completed = 0
    remaining = []

    for pc in plan_courses:
        course = await db.execute(select(Course).where(Course.id == pc.course_id))
        course = course.scalar_one_or_none()
        if not course:
            continue

        if pc.course_id in completed_ids:
            credits_completed += course.credits
        else:
            remaining.append({
                "course_id": course.id,
                "course_code": course.code,
                "course_name": course.name,
                "credits": course.credits,
                "is_elective": pc.is_elective,
            })

    percentage = (
        (credits_completed / plan.total_credits_required * 100)
        if plan.total_credits_required > 0
        else 0
    )

    return {
        "degree_plan_name": plan.name,
        "total_credits_required": plan.total_credits_required,
        "credits_completed": credits_completed,
        "completion_percentage": round(percentage, 1),
        "remaining_courses": remaining,
    }


async def get_financial_summary(db: AsyncSession, student_id: int) -> dict:
    records = await db.execute(
        select(FinancialRecord)
        .where(FinancialRecord.student_id == student_id)
        .order_by(FinancialRecord.created_at.desc())
    )
    records = list(records.scalars().all())

    total_due = sum(float(r.total_amount) for r in records)
    total_paid = sum(float(r.paid_amount) for r in records)

    return {
        "total_due": total_due,
        "total_paid": total_paid,
        "balance": total_due - total_paid,
        "records": records,
    }


async def check_prerequisites(
    db: AsyncSession, student_id: int, course_code: str
) -> dict:
    # Find the course by code
    result = await db.execute(select(Course).where(Course.code == course_code))
    course = result.scalar_one_or_none()
    if not course:
        raise NotFoundError(f"Course with code '{course_code}' not found")

    # Get prerequisites for this course
    from app.models.course import Prerequisite

    prereqs = await db.execute(
        select(Prerequisite).where(Prerequisite.course_id == course.id)
    )
    prereqs = list(prereqs.scalars().all())

    if not prereqs:
        return {
            "course_code": course_code,
            "course_name": course.name,
            "has_prerequisites": False,
            "can_enroll": True,
            "met": [],
            "missing": [],
        }

    # Get student's completed courses
    completed = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade != "F")
    )
    completed_ids = {e.course_id for e in completed.scalars().all()}

    met = []
    missing = []
    for prereq in prereqs:
        prereq_course = await db.execute(
            select(Course).where(Course.id == prereq.prerequisite_course_id)
        )
        prereq_course = prereq_course.scalar_one_or_none()
        if not prereq_course:
            continue

        info = {"course_id": prereq_course.id, "course_code": prereq_course.code, "course_name": prereq_course.name}
        if prereq.prerequisite_course_id in completed_ids:
            met.append(info)
        else:
            missing.append(info)

    return {
        "course_code": course_code,
        "course_name": course.name,
        "has_prerequisites": True,
        "can_enroll": len(missing) == 0,
        "met": met,
        "missing": missing,
    }


async def register_for_course(
    db: AsyncSession, student_id: int, course_code: str, semester: str
) -> dict:
    # Find the course
    result = await db.execute(select(Course).where(Course.code == course_code))
    course = result.scalar_one_or_none()
    if not course:
        raise NotFoundError(f"Course with code '{course_code}' not found")
    if not course.is_active:
        raise NotFoundError(f"Course '{course_code}' is not currently active")

    # Check if already enrolled
    existing = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.course_id == course.id)
        .where(StudentEnrollment.semester == semester)
        .where(StudentEnrollment.status == "enrolled")
    )
    if existing.scalar_one_or_none():
        return {
            "success": False,
            "error": f"Already enrolled in {course_code} for {semester}.",
        }

    # Check prerequisites
    prereq_result = await check_prerequisites(db, student_id, course_code)
    if prereq_result["has_prerequisites"] and not prereq_result["can_enroll"]:
        missing_names = [m["course_code"] for m in prereq_result["missing"]]
        return {
            "success": False,
            "error": f"Missing prerequisites: {', '.join(missing_names)}.",
        }

    # Enroll
    enrollment = StudentEnrollment(
        student_id=student_id,
        course_id=course.id,
        semester=semester,
        status="enrolled",
    )
    db.add(enrollment)
    await db.commit()
    await db.refresh(enrollment)

    return {
        "success": True,
        "enrollment_id": enrollment.id,
        "course_code": course.code,
        "course_name": course.name,
        "semester": semester,
        "credits": course.credits,
    }


async def drop_course(
    db: AsyncSession, student_id: int, course_code: str, semester: str
) -> dict:
    # Find the course
    result = await db.execute(select(Course).where(Course.code == course_code))
    course = result.scalar_one_or_none()
    if not course:
        raise NotFoundError(f"Course with code '{course_code}' not found")

    # Find the enrollment
    enrollment_result = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.course_id == course.id)
        .where(StudentEnrollment.semester == semester)
        .where(StudentEnrollment.status == "enrolled")
    )
    enrollment = enrollment_result.scalar_one_or_none()
    if not enrollment:
        return {
            "success": False,
            "error": f"Not currently enrolled in {course_code} for {semester}.",
        }

    enrollment.status = "withdrawn"
    await db.commit()

    return {
        "success": True,
        "course_code": course.code,
        "course_name": course.name,
        "semester": semester,
        "status": "withdrawn",
    }


async def get_student_schedule(
    db: AsyncSession, student_id: int, semester: str
) -> list[Schedule]:
    enrolled = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.semester == semester)
        .where(StudentEnrollment.status == "enrolled")
    )
    course_ids = [e.course_id for e in enrolled.scalars().all()]
    if not course_ids:
        return []

    schedules = await db.execute(
        select(Schedule)
        .where(Schedule.course_id.in_(course_ids))
        .where(Schedule.semester == semester)
    )
    return list(schedules.scalars().all())


async def get_upcoming_exams(
    db: AsyncSession, student_id: int
) -> list:
    """Get upcoming exams for the student's currently enrolled courses."""
    from datetime import date
    from app.models.exam import Exam

    # Get student's enrolled course IDs
    enrolled = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "enrolled")
    )
    course_ids = [e.course_id for e in enrolled.scalars().all()]
    if not course_ids:
        return []

    # Get exams for those courses that are in the future
    exams = await db.execute(
        select(Exam)
        .where(Exam.course_id.in_(course_ids))
        .where(Exam.exam_date >= date.today())
        .order_by(Exam.exam_date.asc(), Exam.start_time.asc())
    )
    return list(exams.scalars().all())
