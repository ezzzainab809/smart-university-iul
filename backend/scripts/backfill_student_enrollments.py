"""Backfill completed-course history for the students who were seeded without a
full record (Sara El-Amin, Omar Nasser, Lina Farhat), WITHOUT wiping the
database.

Additive & re-runnable: for each student it adds COMPLETED enrollments for the
first N courses of their degree plan (in plan order, so prerequisites stay
satisfied), spread 3 per semester across the earliest semesters — but it skips
any course the student is ALREADY enrolled in, so it never creates duplicates
and is safe to run more than once.

Run with the database up, in the same environment as the backend:
    cd backend
    ./.venv/Scripts/python.exe -m scripts.backfill_student_enrollments
"""

import asyncio

from sqlalchemy import select

from app.database import async_session
from app.models.course_section import CourseSection
from app.models.degree_plan import DegreePlanCourse
from app.models.enrollment import StudentEnrollment
from app.models.enums import EnrollmentStatus
from app.models.semester import Semester
from app.models.student import Student
from app.seed.seed_main import _grade_components

# student_number -> number of completed semesters (3 courses each)
TARGETS = {"2021003": 2, "2021004": 1, "2021005": 3}
GRADES = ["A", "B+", "A-", "B", "B+", "A", "A-", "B", "A"]


async def _section_for(db, course_id: int, semester_id: int) -> CourseSection:
    existing = (await db.execute(
        select(CourseSection)
        .where(CourseSection.course_id == course_id)
        .where(CourseSection.semester_id == semester_id)
    )).unique().scalar_one_or_none()
    if existing:
        return existing
    section = CourseSection(
        course_id=course_id,
        semester_id=semester_id,
        section_code="A",
        capacity=40,
        enrolled_count=0,
    )
    db.add(section)
    await db.flush()
    return section


async def main() -> None:
    async with async_session() as db:
        semesters = list((await db.execute(
            select(Semester).order_by(Semester.start_date)
        )).scalars().all())
        if not semesters:
            print("No semesters found — seed the database first.")
            return

        for snum, num_sems in TARGETS.items():
            student = (await db.execute(
                select(Student).where(Student.student_number == snum)
            )).unique().scalar_one_or_none()
            if not student:
                print(f"{snum}: student not found, skipping")
                continue
            if not student.degree_plan_id:
                print(f"{snum}: no degree plan assigned, skipping")
                continue

            # Courses the student is already enrolled in (any status) — don't
            # touch these, just fill in the rest as completed.
            already = set((await db.execute(
                select(CourseSection.course_id)
                .join(StudentEnrollment,
                      StudentEnrollment.section_id == CourseSection.id)
                .where(StudentEnrollment.student_id == student.id)
            )).scalars().all())

            plan_ids = [r[0] for r in (await db.execute(
                select(DegreePlanCourse.course_id)
                .where(DegreePlanCourse.degree_plan_id == student.degree_plan_id)
                .order_by(DegreePlanCourse.semester_number)
            )).all()]
            chosen = plan_ids[: num_sems * 3]

            added = 0
            for i, course_id in enumerate(chosen):
                if course_id in already:
                    continue  # already has this course — leave it as-is
                sem = semesters[min(i // 3, len(semesters) - 1)]
                section = await _section_for(db, course_id, sem.id)
                letter = GRADES[i % len(GRADES)]
                p, a, f = _grade_components(letter)
                db.add(StudentEnrollment(
                    student_id=student.id,
                    section_id=section.id,
                    grade=letter,
                    partial_grade=p,
                    attendance_grade=a,
                    final_grade=f,
                    status=EnrollmentStatus.COMPLETED.value,
                ))
                added += 1

            if added:
                await db.commit()
                print(f"{snum} ({student.first_name} {student.last_name}): "
                      f"added {added} completed course(s) "
                      f"(had {len(already)} already)")
            else:
                print(f"{snum} ({student.first_name} {student.last_name}): "
                      f"already has all {len(chosen)} target courses, nothing to add")


if __name__ == "__main__":
    asyncio.run(main())
