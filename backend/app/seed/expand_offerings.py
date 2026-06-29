"""Add schedules, exams, and degree plans for the expanded catalog.

Companion to ``expand_catalog.py``. For the 36 newly added EE / ME / CS / BUS
courses it creates weekly class schedules and one upcoming exam each, and it
creates a department degree plan for every department that does not already
have one (Electrical Engineering, Mechanical Engineering, Computer Science,
Business Administration).

Exam dates are placed about two weeks out from the seed date (late June 2026),
which falls in the Summer 2026 session per the academic calendar, so the new
schedules and exams are labelled "Summer 2026".

Purely additive and idempotent: existing rows are never changed, and re-running
skips anything already present (schedules/exams matched per course+semester,
degree plans matched per department). No new users are created.

Run with: python -m app.seed.expand_offerings
"""
import asyncio
from datetime import date, time, timedelta

from sqlalchemy import select

# Import every model so SQLAlchemy can resolve string-based relationships.
import app.models  # noqa: F401
from app.database import async_session
from app.models.course import Course
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.models.department import Department
from app.models.exam import Exam
from app.models.schedule import Schedule
from app.seed.expand_catalog import COURSES  # single source of truth for new courses

SEMESTER = "Summer 2026"
EXAM_BASE_DATE = date(2026, 6, 22)  # ~2 weeks after the 2026-06-12 seed date

# New course codes grouped by their department name (from expand_catalog).
NEW_BY_DEPT: dict[str, list[str]] = {}
for _code, _name, _cr, _dept, _term, _desc in COURSES:
    NEW_BY_DEPT.setdefault(_dept, []).append(_code)
NEW_CODES = [c[0] for c in COURSES]

BUILDING_BY_DEPT = {
    "Electrical Engineering": "Engineering Building",
    "Mechanical Engineering": "Engineering Building",
    "Computer Science": "Science Building",
    "Business Administration": "Business Building",
}
DEPT_OF_CODE = {c[0]: c[3] for c in COURSES}

# Rotations used to spread schedules/exams realistically across the week/day.
DAY_PAIRS = [("Monday", "Wednesday"), ("Tuesday", "Thursday"), ("Sunday", "Tuesday")]
CLASS_TIMES = [(time(9, 0), time(10, 30)), (time(11, 0), time(12, 30)),
               (time(14, 0), time(15, 30)), (time(16, 0), time(17, 30))]
EXAM_TIMES = [(time(9, 0), time(11, 0)), (time(11, 30), time(13, 30)),
              (time(14, 0), time(16, 0))]
EXAM_HALLS = ["Hall A", "Hall B", "Hall C"]

# Departments that should get a degree plan, in course-ordering for the plan.
PLAN_DEPARTMENTS = {
    "Electrical Engineering": "Electrical Engineering Bachelor's Degree",
    "Mechanical Engineering": "Mechanical Engineering Bachelor's Degree",
    "Computer Science": "Computer Science Bachelor's Degree",
    "Business Administration": "Business Administration Bachelor's Degree",
}


async def _seed_schedules_and_exams(db, by_code):
    sched_existing = await db.execute(select(Schedule.course_id, Schedule.semester))
    sched_keys = {(cid, sem) for cid, sem in sched_existing.all()}
    exam_existing = await db.execute(select(Exam.course_id, Exam.semester))
    exam_keys = {(cid, sem) for cid, sem in exam_existing.all()}

    added_sched = added_exam = 0
    for i, code in enumerate(NEW_CODES):
        course = by_code.get(code)
        if course is None:
            continue
        building = BUILDING_BY_DEPT.get(DEPT_OF_CODE[code], "Main Building")

        # Two weekly class sessions, unless this course+semester already has any.
        if (course.id, SEMESTER) not in sched_keys:
            d1, d2 = DAY_PAIRS[i % len(DAY_PAIRS)]
            start, end = CLASS_TIMES[i % len(CLASS_TIMES)]
            room = f"{200 + (i % 30)}"
            for day in (d1, d2):
                db.add(Schedule(
                    course_id=course.id, semester=SEMESTER, instructor_name="Staff",
                    day_of_week=day, start_time=start, end_time=end,
                    room=room, building=building,
                ))
            added_sched += 2

        # One upcoming exam, unless this course+semester already has one.
        if (course.id, SEMESTER) not in exam_keys:
            ex_start, ex_end = EXAM_TIMES[i % len(EXAM_TIMES)]
            db.add(Exam(
                course_id=course.id, semester=SEMESTER,
                exam_type="final" if i % 2 else "midterm",
                exam_date=EXAM_BASE_DATE + timedelta(days=i % 10),
                start_time=ex_start, end_time=ex_end,
                location=EXAM_HALLS[i % len(EXAM_HALLS)],
            ))
            added_exam += 1

    return added_sched, added_exam


async def _seed_degree_plans(db, dept_by_name):
    existing_plans = await db.execute(select(DegreePlan.department_id))
    depts_with_plan = {row[0] for row in existing_plans.all()}

    added_plans = 0
    for dept_name, plan_name in PLAN_DEPARTMENTS.items():
        dept = dept_by_name.get(dept_name)
        if dept is None or dept.id in depts_with_plan:
            continue

        # All of this department's courses, ordered by code, form the core plan.
        rows = await db.execute(
            select(Course).where(Course.department_id == dept.id)
        )
        courses = sorted(rows.scalars().unique().all(), key=lambda c: c.code)
        if not courses:
            continue

        plan = DegreePlan(
            name=plan_name,
            department_id=dept.id,
            total_credits_required=sum(c.credits for c in courses),
            total_semesters=(len(courses) + 1) // 2,  # ~2 courses per semester
        )
        db.add(plan)
        await db.flush()
        for i, course in enumerate(courses):
            db.add(DegreePlanCourse(
                degree_plan_id=plan.id, course_id=course.id,
                semester_number=(i // 2) + 1, is_elective=False,
            ))
        added_plans += 1
        print(f"  degree plan: {plan_name} "
              f"({len(courses)} courses, {plan.total_credits_required} credits)")

    return added_plans


async def main() -> None:
    async with async_session() as db:
        code_rows = await db.execute(select(Course))
        by_code = {c.code: c for c in code_rows.scalars().unique().all()}
        dept_rows = await db.execute(select(Department))
        dept_by_name = {d.name: d for d in dept_rows.scalars().unique().all()}

        added_sched, added_exam = await _seed_schedules_and_exams(db, by_code)
        added_plans = await _seed_degree_plans(db, dept_by_name)
        await db.commit()

        print(f"Schedules added: {added_sched}")
        print(f"Exams added:     {added_exam}")
        print(f"Degree plans added: {added_plans}")


if __name__ == "__main__":
    asyncio.run(main())
