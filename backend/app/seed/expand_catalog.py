"""Expand the course catalog to match the RAG knowledge corpus.

Adds the Electrical Engineering, Mechanical Engineering, Computer Science
(beyond CS101/201/301), and Business Administration courses and their
prerequisite edges described in app/seed/rag_docs/. This keeps the structured
DB consistent with the documents, so the agent's catalog/prerequisite tools and
the knowledge base agree.

Catalog-only: courses are added without instructors, schedules, exams, or
enrollments (no new users are created — the seeded students are all CCE/CS).
Idempotent: existing courses and prerequisite edges (matched by code) are
skipped, so it is safe to re-run and it never duplicates rows.

Run with: python -m app.seed.expand_catalog
"""
import asyncio

from sqlalchemy import select

# Import every model so SQLAlchemy can resolve string-based relationships.
import app.models  # noqa: F401
from app.database import async_session
from app.models.course import Course, Prerequisite
from app.models.dean import Dean  # noqa: F401
from app.models.department import Department
from app.models.department_head import DepartmentHead  # noqa: F401
from app.models.faculty import Faculty  # noqa: F401
from app.models.professor import Professor  # noqa: F401


# (code, name, credits, department_name, semester_offered, description)
COURSES: list[tuple] = [
    # --- Electrical Engineering (Faculty of Engineering and Technology) ---
    ("EE201", "Electric Circuits I", 3, "Electrical Engineering", "Fall",
     "Circuit analysis: voltage, current, resistance, Kirchhoff's laws, nodal and mesh analysis."),
    ("EE202", "Electric Circuits II", 3, "Electrical Engineering", "Spring",
     "AC analysis, phasors, power, resonance, and transient response."),
    ("EE210", "Electronics I", 3, "Electrical Engineering", "Spring",
     "Semiconductor devices, diodes, transistors, and basic amplifier circuits."),
    ("EE220", "Signals and Systems", 3, "Electrical Engineering", "Fall",
     "Continuous and discrete signals, LTI systems, convolution, and Fourier analysis."),
    ("EE230", "Electromagnetics", 3, "Electrical Engineering", "Spring",
     "Electric and magnetic fields, Maxwell's equations, and wave propagation."),
    ("EE310", "Power Systems", 3, "Electrical Engineering", "Fall",
     "Generation, transmission, and distribution of power, transformers, three-phase systems."),
    ("EE320", "Control Systems", 3, "Electrical Engineering", "Spring",
     "Feedback control, system modeling, stability, and controller design."),
    ("EE330", "Communication Systems", 3, "Electrical Engineering", "Fall",
     "Analog and digital modulation, noise, and communication-link design."),
    ("EE400", "Senior Design Project I", 3, "Electrical Engineering", "Fall",
     "First half of the EE capstone: problem definition, survey, requirements, and design."),
    ("EE410", "Senior Design Project II", 3, "Electrical Engineering", "Spring",
     "Second half of the EE capstone: implementation, testing, evaluation, and defense."),
    # --- Mechanical Engineering (Faculty of Engineering and Technology) ---
    ("ME201", "Statics", 3, "Mechanical Engineering", "Fall",
     "Forces, moments, equilibrium of rigid bodies, trusses, and friction."),
    ("ME202", "Dynamics", 3, "Mechanical Engineering", "Spring",
     "Kinematics and kinetics of particles and rigid bodies, work, energy, momentum."),
    ("ME210", "Thermodynamics I", 3, "Mechanical Engineering", "Spring",
     "Energy, heat, work, the laws of thermodynamics, and properties of pure substances."),
    ("ME220", "Mechanics of Materials", 3, "Mechanical Engineering", "Fall",
     "Stress, strain, torsion, bending, and deflection of structural members."),
    ("ME230", "Fluid Mechanics", 3, "Mechanical Engineering", "Fall",
     "Fluid statics and dynamics, Bernoulli's equation, flow in pipes, fluid machinery."),
    ("ME310", "Heat Transfer", 3, "Mechanical Engineering", "Spring",
     "Conduction, convection, radiation, and the design of heat-exchange systems."),
    ("ME320", "Machine Design", 3, "Mechanical Engineering", "Fall",
     "Design of machine elements: shafts, gears, bearings, and fasteners."),
    ("ME330", "Manufacturing Processes", 3, "Mechanical Engineering", "Spring",
     "Machining, casting, forming, joining, and modern manufacturing methods."),
    ("ME400", "Senior Design Project I", 3, "Mechanical Engineering", "Fall",
     "First half of the ME capstone: problem definition, survey, requirements, and design."),
    ("ME410", "Senior Design Project II", 3, "Mechanical Engineering", "Spring",
     "Second half of the ME capstone: build, test, evaluate, and defend the design."),
    # --- Computer Science (beyond the seeded CS101/CS201/CS301) ---
    ("CS210", "Discrete Mathematics", 3, "Computer Science", "Spring",
     "Logic, sets, relations, functions, combinatorics, and graph theory."),
    ("CS310", "Theory of Computation", 3, "Computer Science", "Spring",
     "Automata, formal languages, computability, and the limits of computation."),
    ("CS320", "Database Systems", 3, "Computer Science", "Fall",
     "Relational databases, SQL, design, and transactions with a software-systems emphasis."),
    ("CS330", "Software Systems", 3, "Computer Science", "Spring",
     "Building larger software systems, design patterns, testing, collaborative development."),
    ("CS400", "Senior Project", 3, "Computer Science", "Fall",
     "Capstone software project designed and built under faculty supervision."),
    # --- Business Administration (Faculty of Business and Management) ---
    ("BUS101", "Principles of Management", 3, "Business Administration", "Fall",
     "Planning, organizing, leading, and controlling, and the role of managers."),
    ("BUS110", "Financial Accounting", 3, "Business Administration", "Fall",
     "The accounting cycle, financial statements, recording and reporting transactions."),
    ("BUS120", "Microeconomics", 3, "Business Administration", "Spring",
     "Supply and demand, consumer and producer behavior, market structures, pricing."),
    ("BUS130", "Business Statistics", 3, "Business Administration", "Spring",
     "Descriptive and inferential statistics applied to business decisions."),
    ("BUS210", "Marketing Principles", 3, "Business Administration", "Fall",
     "Markets, the marketing mix, consumer behavior, and marketing strategy."),
    ("BUS220", "Managerial Accounting", 3, "Business Administration", "Spring",
     "Cost behavior, budgeting, and accounting for internal decision making."),
    ("BUS230", "Organizational Behavior", 3, "Business Administration", "Spring",
     "Individual and group behavior, motivation, teams, and organizational culture."),
    ("BUS310", "Corporate Finance", 3, "Business Administration", "Fall",
     "Time value of money, valuation, capital budgeting, and financing decisions."),
    ("BUS320", "Operations Management", 3, "Business Administration", "Fall",
     "Processes, supply chains, quality, and operations strategy."),
    ("BUS330", "Business Law and Ethics", 3, "Business Administration", "Spring",
     "Legal environment of business, contracts, and ethical decision making."),
    ("BUS400", "Strategic Management Capstone", 3, "Business Administration", "Fall",
     "Capstone integrating all functional areas through case analysis and a business project."),
]

# (course_code, prerequisite_code) — references existing seeded courses too
# (MATH202, PHYS201, CS101, CS201, CS301).
PREREQUISITES: list[tuple[str, str]] = [
    # EE chain
    ("EE202", "EE201"), ("EE210", "EE201"), ("EE220", "MATH202"),
    ("EE230", "PHYS201"), ("EE230", "MATH202"), ("EE310", "EE202"),
    ("EE320", "EE220"), ("EE330", "EE220"), ("EE400", "EE310"),
    ("EE400", "EE320"), ("EE410", "EE400"),
    # ME chain
    ("ME202", "ME201"), ("ME210", "PHYS201"), ("ME210", "MATH202"),
    ("ME220", "ME201"), ("ME230", "ME202"), ("ME310", "ME210"),
    ("ME320", "ME220"), ("ME330", "ME220"), ("ME400", "ME320"),
    ("ME400", "ME330"), ("ME410", "ME400"),
    # CS chain
    ("CS210", "CS101"), ("CS310", "CS210"), ("CS310", "CS301"),
    ("CS320", "CS201"), ("CS330", "CS201"), ("CS400", "CS301"),
    # Business chain
    ("BUS210", "BUS101"), ("BUS220", "BUS110"), ("BUS230", "BUS101"),
    ("BUS310", "BUS110"), ("BUS310", "BUS120"), ("BUS320", "BUS130"),
    ("BUS330", "BUS101"), ("BUS400", "BUS310"),
]


async def main() -> None:
    async with async_session() as db:
        # Resolve departments by name.
        dept_rows = await db.execute(select(Department))
        dept_by_name = {d.name: d for d in dept_rows.scalars().unique().all()}
        missing_depts = {c[3] for c in COURSES} - set(dept_by_name)
        if missing_depts:
            print(f"Aborting — missing departments: {sorted(missing_depts)}")
            return

        # Existing courses by code.
        existing_rows = await db.execute(select(Course))
        by_code = {c.code: c for c in existing_rows.scalars().unique().all()}

        # 1) Insert new courses.
        added_courses = []
        for code, name, credits, dept_name, term, desc in COURSES:
            if code in by_code:
                continue
            course = Course(
                code=code, name=name, credits=credits,
                department_id=dept_by_name[dept_name].id,
                semester_offered=term, description=desc, instructor_id=None,
            )
            db.add(course)
            added_courses.append(code)
        if added_courses:
            await db.flush()
            refreshed = await db.execute(select(Course))
            by_code = {c.code: c for c in refreshed.scalars().unique().all()}

        # 2) Insert new prerequisite edges (skip any that already exist).
        existing_prereq_rows = await db.execute(select(Prerequisite))
        existing_edges = {
            (p.course_id, p.prerequisite_course_id)
            for p in existing_prereq_rows.scalars().unique().all()
        }
        added_edges = []
        skipped_missing = []
        for course_code, prereq_code in PREREQUISITES:
            course = by_code.get(course_code)
            prereq = by_code.get(prereq_code)
            if course is None or prereq is None:
                skipped_missing.append((course_code, prereq_code))
                continue
            edge = (course.id, prereq.id)
            if edge in existing_edges:
                continue
            db.add(Prerequisite(course_id=course.id, prerequisite_course_id=prereq.id))
            added_edges.append((course_code, prereq_code))

        await db.commit()

        print(f"Courses added:        {len(added_courses)} ({', '.join(added_courses) or 'none'})")
        print(f"Prerequisites added:  {len(added_edges)}")
        if skipped_missing:
            print(f"Prereqs skipped (missing course): {skipped_missing}")


if __name__ == "__main__":
    asyncio.run(main())
