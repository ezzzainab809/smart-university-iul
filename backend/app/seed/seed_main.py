"""
Seed script for Smart University Assistant.
Run with: python -m app.seed.seed_main
"""

import asyncio
from datetime import date, datetime, time

from sqlalchemy import select

from app.core.security import hash_password
from app.database import async_session, engine
from app.models.announcement import Announcement
from app.models.base import Base
from app.models.campus_location import CampusLocation
from app.models.course import Course, Prerequisite
from app.models.course_offered_season import CourseOfferedSeason
from app.models.course_section import CourseSection
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.dean import Dean
from app.models.enrollment import StudentEnrollment
from app.models.enums import (
    ExamType,
    Grade,
    ProfessorTitle,
    EnrollmentStatus,
    SemesterType,
)
from app.models.exam import Exam
from app.models.faculty import Faculty
from app.models.faculty_member import FacultyMember
from app.models.faq import FAQ
from app.models.financial import FinancialRecord, TuitionFee
from app.models.professor import Professor
from app.models.schedule import Schedule
from app.models.semester import Semester
from app.models.student import Student
from app.models.user import User

def _grade_components(letter: str) -> tuple[float, float, float]:
    """Split a letter grade into (partial/30, attendance/10, final/60) summing
    to a total within that letter's band on the IUL 100-point scale."""
    targets = {
        "A+": 97, "A": 93, "A-": 91, "B+": 88, "B": 85, "B-": 82,
        "C+": 78, "C": 75, "C-": 72, "D+": 68, "D": 63, "D-": 61, "F": 50,
    }
    total = targets.get(letter, 75)
    return round(total * 0.30, 2), round(total * 0.10, 2), round(total * 0.60, 2)

async def seed():
    async with async_session() as db:
        # Check if already seeded
        existing = await db.execute(select(Department))
        if existing.scalars().first():
            print("Database already seeded. Skipping.")
            return

        print("Seeding faculties...")
        # The nine faculties of the Islamic University of Lebanon (IUL).
        # The first three carry the demo departments/dean below, so their
        # order must stay fixed (indices 0, 1, 2 are referenced afterwards).
        faculties = [
            Faculty(
                name="Faculty of Engineering",
                code="ENG",
                description="Faculty of Engineering",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Sciences and Arts",
                code="FSA",
                description="Faculty of Sciences and Arts",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Economics and Business Administration",
                code="FEBA",
                description="Faculty of Economics and Business Administration",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Public Health",
                code="FPH",
                description="Faculty of Public Health",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Law",
                code="FL",
                description="Faculty of Law",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Political, Administrative and Diplomatic Sciences",
                code="FPADS",
                description="Faculty of Political, Administrative and Diplomatic Sciences",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Islamic Studies",
                code="FIS",
                description="Faculty of Islamic Studies",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Letters and Human Sciences",
                code="FLHS",
                description="Faculty of Letters and Human Sciences",
                established_year=1996,
            ),
            Faculty(
                name="Faculty of Tourism Sciences",
                code="FTS",
                description="Faculty of Tourism Sciences",
                established_year=1996,
            ),
        ]
        db.add_all(faculties)
        await db.flush()

        print("Seeding departments...")
        fet = faculties[0]   # Faculty of Engineering — holds CCE, EE, ME + the dean
        fs = faculties[1]    # Faculty of Sciences and Arts — holds CS
        fbm = faculties[2]   # Faculty of Economics and Business Administration — holds BA

        departments = [
            Department(
                name="Computer and Communications Engineering",
                code="CCE",
                description="Department of Computer and Communications Engineering",
                about=(
                    "Computer and Communications Engineering combines computing with communication systems. "
                    "Students learn how computers are built, how they talk to each other over networks, and how to "
                    "design intelligent and secure systems. Core areas include digital logic, computer architecture, "
                    "operating systems, databases, computer networks, software engineering, artificial intelligence, "
                    "machine learning, embedded systems, and cybersecurity. Graduates typically work as software "
                    "engineers, network architects, ML engineers, embedded systems developers, or security analysts."
                ),
                building="Engineering Building",
                contact_email="cce@university.edu",
                contact_phone="+961-1-234-5678",
                faculty_id=fet.id,
            ),
            Department(
                name="Computer Science",
                code="CS",
                description="Department of Computer Science",
                about=(
                    "Computer Science focuses on the theory and practice of computing — algorithms, programming "
                    "languages, data structures, and software design. The curriculum covers programming "
                    "fundamentals, object-oriented design, algorithms, theory of computation, and applied software "
                    "development. Graduates pursue careers in software engineering, research, data science, and "
                    "academia."
                ),
                building="Science Building",
                contact_email="cs@university.edu",
                faculty_id=fs.id,
            ),
            Department(
                name="Electrical Engineering",
                code="EE",
                description="Department of Electrical Engineering",
                about=(
                    "Electrical Engineering covers the design and analysis of electrical systems, from "
                    "low-power electronics to large-scale power grids. Students study circuits, signals, "
                    "electromagnetics, power systems, and control. Career paths include power engineering, "
                    "electronics design, telecommunications, and renewable energy systems."
                ),
                building="Engineering Building",
                faculty_id=fet.id,
            ),
            Department(
                name="Mechanical Engineering",
                code="ME",
                description="Department of Mechanical Engineering",
                about=(
                    "Mechanical Engineering applies physics and materials science to design, analyze, and "
                    "manufacture mechanical systems. Topics include thermodynamics, fluid mechanics, dynamics, "
                    "materials, manufacturing, and mechatronics. Graduates work in automotive, aerospace, "
                    "manufacturing, HVAC, and robotics industries."
                ),
                building="Engineering Building",
                faculty_id=fet.id,
            ),
            Department(
                name="Business Administration",
                code="BA",
                description="Department of Business Administration",
                about=(
                    "Business Administration prepares students to lead and operate organizations. The "
                    "curriculum spans management, finance, accounting, marketing, operations, and strategy. "
                    "Graduates pursue roles in management, consulting, banking, entrepreneurship, and corporate "
                    "finance."
                ),
                building="Business Building",
                faculty_id=fbm.id,
            ),
        ]
        db.add_all(departments)
        await db.flush()

        print("Seeding users, professors, department heads, and deans...")
        admin_user = User(
            email="admin@university.edu",
            hashed_password=hash_password("admin123"),
            is_admin=True,
        )
        db.add(admin_user)
        await db.flush()

        # Seed professors. Each professor gets one User row, one FacultyMember
        # row carrying shared personal info, and one Professor row holding the
        # academic title + department.
        professor_data = [
            ("Ahmad", "Khalil", departments[0].id, ProfessorTitle.PROFESSOR.value, "Artificial Intelligence"),
            ("Sara", "Mansour", departments[1].id, ProfessorTitle.ASSOCIATE_PROFESSOR.value, "Machine Learning"),
            ("Omar", "Hassan", departments[2].id, ProfessorTitle.PROFESSOR.value, "Power Systems"),
            ("Rami", "Jaber", departments[3].id, ProfessorTitle.ASSISTANT_PROFESSOR.value, "Mechatronics"),
            ("Lina", "Khoury", departments[4].id, ProfessorTitle.PROFESSOR.value, "Finance"),
            ("Nadia", "Safi", departments[0].id, ProfessorTitle.LECTURER.value, "Database Systems"),
            ("Karim", "Fares", departments[0].id, ProfessorTitle.ASSOCIATE_PROFESSOR.value, "Software Engineering"),
            ("Hana", "Sabbagh", departments[0].id, ProfessorTitle.ASSISTANT_PROFESSOR.value, "Computer Networks"),
        ]

        professor_users = []
        for fname, lname, dept_id, title, spec in professor_data:
            user = User(
                email=f"{fname.lower()}.{lname.lower()}@university.edu",
                hashed_password=hash_password("prof123"),
            )
            db.add(user)
            professor_users.append((user, fname, lname, dept_id, title, spec))
        await db.flush()

        professors = []
        for idx, (user, fname, lname, dept_id, title, spec) in enumerate(professor_users):
            fm = FacultyMember(
                user_id=user.id,
                employee_id=f"EMP{idx + 100:04d}",
                first_name=fname,
                last_name=lname,
            )
            db.add(fm)
            await db.flush()
            prof = Professor(
                faculty_member_id=fm.id,
                department_id=dept_id,
                title=title,
                specialization=spec,
            )
            db.add(prof)
            professors.append(prof)
        await db.flush()

        # Seed department head. Separate user/faculty_member here, but note
        # that the new schema allows a single faculty_member to hold multiple
        # roles (e.g. professor + department head).
        dept_head_user = User(
            email="mahmoud.dean@university.edu",
            hashed_password=hash_password("head123"),
        )
        db.add(dept_head_user)
        await db.flush()

        dept_head_fm = FacultyMember(
            user_id=dept_head_user.id,
            employee_id="DH001",
            first_name="Mahmoud",
            last_name="Al-Ahmad",
        )
        db.add(dept_head_fm)
        await db.flush()

        dept_head = DepartmentHead(
            faculty_member_id=dept_head_fm.id,
            department_id=departments[0].id,
            title="Department Head",
            appointment_date=date(2020, 9, 1),
            term_start=date(2023, 9, 1),
        )
        db.add(dept_head)
        await db.flush()

        # Link department head to department
        departments[0].head_of_department_id = dept_head.id
        await db.flush()

        # Seed dean.
        dean_user = User(
            email="farid.dean@university.edu",
            hashed_password=hash_password("dean123"),
        )
        db.add(dean_user)
        await db.flush()

        dean_fm = FacultyMember(
            user_id=dean_user.id,
            employee_id="DEAN001",
            first_name="Farid",
            last_name="El-Sayed",
        )
        db.add(dean_fm)
        await db.flush()

        dean = Dean(
            faculty_member_id=dean_fm.id,
            faculty_id=fet.id,
            title="Dean",
            appointment_date=date(2018, 9, 1),
            term_start=date(2023, 9, 1),
        )
        db.add(dean)
        await db.flush()

        print("Seeding students...")
        student_users = []
        for i, (fname, lname) in enumerate(
            [
                ("Mostafa", "Hussein"),
                ("Ahmad", "Raad"),
                ("Sara", "El-Amin"),
                ("Omar", "Nasser"),
                ("Lina", "Farhat"),
            ]
        ):
            user = User(
                email=f"{fname.lower()}.{lname.lower()}@students.university.edu",
                hashed_password=hash_password("student123"),
                rfid_tag=f"RFID{1001 + i}",
            )
            db.add(user)
            student_users.append((user, fname, lname))

        await db.flush()

        students = []
        for i, (user, fname, lname) in enumerate(student_users):
            student = Student(
                user_id=user.id,
                student_number=f"202100{i + 1}",
                first_name=fname,
                last_name=lname,
                department_id=departments[0].id,
                degree_plan_id=None,  # Will set after creating degree plan
                enrollment_year=2021,
            )
            db.add(student)
            students.append(student)
        await db.flush()

        print("Seeding courses...")
        cce = departments[0]
        cs = departments[1]

        # Assign professors to courses
        prof_by_dept = {d.id: [p for p in professors if p.department_id == d.id] for d in departments}

        courses_data = [
            # CCE Courses
            Course(code="CCE200", name="Digital Logic Design", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Introduction to digital circuits, Boolean algebra, and logic gates.", instructor_id=professors[0].id if professors else None),
            Course(code="CCE210", name="Data Structures", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Arrays, linked lists, trees, graphs, sorting and searching algorithms.", instructor_id=professors[5].id if len(professors) > 5 else None),
            Course(code="CCE220", name="Computer Architecture", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="CPU design, memory hierarchy, instruction set architecture.", instructor_id=professors[0].id if professors else None),
            Course(code="CCE230", name="Operating Systems", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Process management, memory management, file systems, concurrency.", instructor_id=professors[6].id if len(professors) > 6 else None),
            Course(code="CCE240", name="Database Systems", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="Relational databases, SQL, normalization, transaction management.", instructor_id=professors[5].id if len(professors) > 5 else None),
            Course(code="CCE250", name="Computer Networks", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="OSI model, TCP/IP, routing, network security fundamentals.", instructor_id=professors[7].id if len(professors) > 7 else None),
            Course(code="CCE260", name="Software Engineering", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="Software development lifecycle, agile methodologies, UML, testing.", instructor_id=professors[6].id if len(professors) > 6 else None),
            Course(code="CCE270", name="Artificial Intelligence", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="Search algorithms, knowledge representation, machine learning basics.", instructor_id=professors[0].id if professors else None),
            Course(code="CCE280", name="Web Development", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="HTML, CSS, JavaScript, backend frameworks, RESTful APIs.", instructor_id=professors[5].id if len(professors) > 5 else None),
            Course(code="CCE290", name="Embedded Systems", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="Microcontrollers, real-time systems, IoT fundamentals.", instructor_id=professors[0].id if professors else None),
            Course(code="CCE300", name="Machine Learning", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Supervised and unsupervised learning, neural networks, deep learning.", instructor_id=professors[1].id if len(professors) > 1 else None),
            Course(code="CCE310", name="Cybersecurity", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="Network security, cryptography, ethical hacking, security policies.", instructor_id=professors[7].id if len(professors) > 7 else None),
            Course(code="CCE400", name="Final Year Project I", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="First part of the capstone project. Proposal and design phase.", instructor_id=professors[0].id if professors else None),
            Course(code="CCE410", name="Final Year Project II", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="Second part of the capstone project. Implementation and presentation.", instructor_id=professors[0].id if professors else None),
            # CS Courses
            Course(code="CS101", name="Introduction to Programming", credits=3, department_id=cs.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Fundamentals of programming using Python.", instructor_id=professors[1].id if len(professors) > 1 else None),
            Course(code="CS201", name="Object-Oriented Programming", credits=3, department_id=cs.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="OOP concepts using Java: classes, inheritance, polymorphism.", instructor_id=professors[1].id if len(professors) > 1 else None),
            Course(code="CS301", name="Algorithms", credits=3, department_id=cs.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Algorithm design, complexity analysis, dynamic programming, greedy algorithms.", instructor_id=professors[1].id if len(professors) > 1 else None),
            # General
            Course(code="MATH201", name="Calculus I", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Limits, derivatives, integrals, fundamental theorem of calculus.", instructor_id=None),
            Course(code="MATH202", name="Calculus II", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Spring")], description="Sequences, series, multivariable calculus.", instructor_id=None),
            Course(code="PHYS201", name="Physics I", credits=3, department_id=cce.id, offered_seasons=[CourseOfferedSeason(season="Fall")], description="Mechanics, waves, thermodynamics.", instructor_id=None),
        ]
        db.add_all(courses_data)
        await db.flush()

        print("Seeding prerequisites...")
        course_map = {c.code: c for c in courses_data}
        prereqs = [
            Prerequisite(course_id=course_map["CCE220"].id, prerequisite_course_id=course_map["CCE200"].id),
            Prerequisite(course_id=course_map["CCE230"].id, prerequisite_course_id=course_map["CCE210"].id),
            Prerequisite(course_id=course_map["CCE240"].id, prerequisite_course_id=course_map["CCE210"].id),
            Prerequisite(course_id=course_map["CCE250"].id, prerequisite_course_id=course_map["CCE200"].id),
            Prerequisite(course_id=course_map["CCE270"].id, prerequisite_course_id=course_map["CCE210"].id),
            Prerequisite(course_id=course_map["CCE280"].id, prerequisite_course_id=course_map["CCE210"].id),
            Prerequisite(course_id=course_map["CCE290"].id, prerequisite_course_id=course_map["CCE220"].id),
            Prerequisite(course_id=course_map["CCE300"].id, prerequisite_course_id=course_map["CCE270"].id),
            Prerequisite(course_id=course_map["CCE310"].id, prerequisite_course_id=course_map["CCE250"].id),
            Prerequisite(course_id=course_map["CCE400"].id, prerequisite_course_id=course_map["CCE300"].id),
            Prerequisite(course_id=course_map["CCE400"].id, prerequisite_course_id=course_map["CCE310"].id),
            Prerequisite(course_id=course_map["CCE410"].id, prerequisite_course_id=course_map["CCE400"].id),
            Prerequisite(course_id=course_map["MATH202"].id, prerequisite_course_id=course_map["MATH201"].id),
            Prerequisite(course_id=course_map["CS201"].id, prerequisite_course_id=course_map["CS101"].id),
            Prerequisite(course_id=course_map["CS301"].id, prerequisite_course_id=course_map["CCE210"].id),
        ]
        db.add_all(prereqs)
        await db.flush()

        print("Seeding degree plans...")
        plan_courses = courses_data[:14]
        cce_plan = DegreePlan(
            name="CCE Bachelor's Degree",
            department_id=cce.id,
            total_credits_required=sum(c.credits for c in plan_courses),
            total_semesters=10,  # IUL CCE is a 5-year / 10-semester program
        )
        db.add(cce_plan)
        await db.flush()

        # Update students' degree plan
        for student in students:
            student.degree_plan_id = cce_plan.id
        await db.flush()

        for i, course in enumerate(plan_courses):
            db.add(
                DegreePlanCourse(
                    degree_plan_id=cce_plan.id,
                    course_id=course.id,
                    semester_number=(i // 3) + 1,
                    is_elective=False,
                )
            )
        await db.flush()

        print("Seeding semesters...")
        # Calendar rows for every semester the seed will reference. Dates here
        # are placeholders that match the convention in agent_config (Fall YYYY
        # = Sep YYYY-1 to Jan YYYY; Spring YYYY = Feb YYYY to Jun YYYY).
        semester_specs = [
            ("Spring 2024", "Spring", 2024),
            ("Fall 2025",   "Fall",   2025),
            ("Spring 2025", "Spring", 2025),
            ("Fall 2026",   "Fall",   2026),
            ("Spring 2026", "Spring", 2026),
        ]
        from datetime import datetime, timedelta
        semesters_by_name: dict[str, Semester] = {}
        for name, season, year in semester_specs:
            if season == "Spring":
                start = date(year, 2, 1)
                end = date(year, 5, 31)
            else:  # Fall
                # Fall YYYY runs Sep (YYYY-1) to Jan YYYY
                start = date(year - 1, 9, 1)
                end = date(year, 1, 31)
            sem = Semester(
                name=name,
                type=season,
                year=year,
                start_date=start,
                end_date=end,
                registration_opens_at=datetime.combine(start, time(0, 0)) - timedelta(days=30),
                registration_closes_at=datetime.combine(start, time(0, 0)) - timedelta(days=1),
                add_drop_closes_at=datetime.combine(start, time(0, 0)) + timedelta(days=14),
                is_current=(name == "Spring 2026"),
            )
            db.add(sem)
            semesters_by_name[name] = sem
        await db.flush()

        # Helper: get or create a section for (course_id, semester_name).
        sections_cache: dict[tuple[int, str], CourseSection] = {}

        async def section_for(course_id: int, sem_name: str) -> CourseSection:
            key = (course_id, sem_name)
            if key in sections_cache:
                return sections_cache[key]
            sem = semesters_by_name[sem_name]
            # Find the instructor on the course catalog (if any) as the default
            course = next((c for c in courses_data if c.id == course_id), None)
            instructor_id = course.instructor_id if course else None
            section = CourseSection(
                course_id=course_id,
                semester_id=sem.id,
                section_code="A",
                instructor_id=instructor_id,
                capacity=40,
                enrolled_count=0,
            )
            db.add(section)
            await db.flush()
            sections_cache[key] = section
            return section

        print("Seeding enrollments...")
        # Note: Semester labels follow the academic-year convention used at IUL:
        # "Fall YYYY" = the Fall semester of academic year ending in YYYY (Sep YYYY-1 to Jan YYYY).
        # "Spring YYYY" = the Spring semester of academic year ending in YYYY (Feb YYYY to Jun YYYY).
        # So Fall 2026 (Sep 2025-Jan 2026) immediately precedes Spring 2026 (Feb-Jun 2026).
        semesters_grades = [
            ("Spring 2024", [Grade.A, Grade.B_PLUS, Grade.A_MINUS, Grade.B]),
            ("Fall 2025", [Grade.B_PLUS, Grade.A, Grade.B, Grade.A_MINUS]),
            ("Spring 2025", [Grade.A_MINUS, Grade.B, Grade.B_PLUS, Grade.A]),
            ("Fall 2026", [Grade.B, Grade.A_MINUS, Grade.A, Grade.B_PLUS]),
        ]

        for student in students[:2]:
            for sem_idx, (sem_name, grades) in enumerate(semesters_grades):
                start = sem_idx * 3
                end = min(start + 3, len(courses_data[:14]))
                for course_idx in range(start, end):
                    grade = grades[course_idx % len(grades)]
                    course_id = courses_data[course_idx].id
                    section = await section_for(course_id, sem_name)
                    p, a, f = _grade_components(grade.value)
                    db.add(
                        StudentEnrollment(
                            student_id=student.id,
                            section_id=section.id,
                            grade=grade.value,
                            partial_grade=p,
                            attendance_grade=a,
                            final_grade=f,
                            status=EnrollmentStatus.COMPLETED.value,
                        )
                    )


            # Current semester enrollment
            spring_section = await section_for(course_map["CCE400"].id, "Spring 2026")
            db.add(
                StudentEnrollment(
                    student_id=student.id,
                    section_id=spring_section.id,
                    status=EnrollmentStatus.ENROLLED.value,
                )
            )
        await db.flush()

        # Partial, varied history for the remaining students (Sara, Omar, Lina)
        # so their Transcript / Fees / Degree-Progress pages populate and the
        # Course Planner shows a *partial* (not full) remaining plan. Each passes
        # the first N plan courses in order, which keeps prerequisites satisfied.
        # student index -> number of completed semesters (3 courses each).
        extra_history = {
            2: 2,  # Sara El-Amin -> 2 semesters (6 courses)
            3: 1,  # Omar Nasser  -> 1 semester  (3 courses)
            4: 3,  # Lina Farhat  -> 3 semesters (9 courses)
        }
        for s_idx, num_sems in extra_history.items():
            if s_idx >= len(students):
                continue
            student = students[s_idx]
            for sem_idx in range(num_sems):
                sem_name, grades = semesters_grades[sem_idx]
                start = sem_idx * 3
                end = min(start + 3, len(courses_data[:14]))
                for course_idx in range(start, end):
                    grade = grades[course_idx % len(grades)]
                    course_id = courses_data[course_idx].id
                    section = await section_for(course_id, sem_name)
                    p, a, f = _grade_components(grade.value)
                    db.add(
                        StudentEnrollment(
                            student_id=student.id,
                            section_id=section.id,
                            grade=grade.value,
                            partial_grade=p,
                            attendance_grade=a,
                            final_grade=f,
                            status=EnrollmentStatus.COMPLETED.value,
                        )
                    )
        await db.flush()

        print("Seeding schedules...")
        current_semester = "Spring 2026"
        schedule_data = [
            (course_map["CCE240"].id, "Dr. Nadia Safi", "Monday", time(9, 0), time(10, 30), "201", "Engineering Building"),
            (course_map["CCE240"].id, "Dr. Nadia Safi", "Wednesday", time(9, 0), time(10, 30), "201", "Engineering Building"),
            (course_map["CCE260"].id, "Dr. Karim Fares", "Tuesday", time(11, 0), time(12, 30), "305", "Engineering Building"),
            (course_map["CCE260"].id, "Dr. Karim Fares", "Thursday", time(11, 0), time(12, 30), "305", "Engineering Building"),
            (course_map["CCE270"].id, "Dr. Hana Sabbagh", "Monday", time(14, 0), time(15, 30), "Lab 3", "Science Building"),
            (course_map["CCE270"].id, "Dr. Hana Sabbagh", "Wednesday", time(14, 0), time(15, 30), "Lab 3", "Science Building"),
            (course_map["CCE400"].id, "Dr. Ahmad Khalil", "Friday", time(10, 0), time(12, 0), "Seminar Room", "Engineering Building"),
        ]
        for cid, instructor, day, start, end, room, building in schedule_data:
            section = await section_for(cid, current_semester)
            db.add(
                Schedule(
                    section_id=section.id,
                    instructor_name=instructor,
                    day_of_week=day,
                    start_time=start,
                    end_time=end,
                    room=room,
                    building=building,
                )
            )
        await db.flush()

        print("Seeding exams...")
        exam_data = [
            (course_map["CCE240"].id, ExamType.MIDTERM.value, date(2026, 4, 10), time(9, 0), time(11, 0), "Hall A"),
            (course_map["CCE260"].id, ExamType.MIDTERM.value, date(2026, 4, 12), time(11, 0), time(13, 0), "Hall B"),
            (course_map["CCE270"].id, ExamType.MIDTERM.value, date(2026, 4, 14), time(14, 0), time(16, 0), "Hall A"),
            (course_map["CCE240"].id, ExamType.FINAL.value, date(2026, 6, 15), time(9, 0), time(12, 0), "Hall A"),
            (course_map["CCE260"].id, ExamType.FINAL.value, date(2026, 6, 17), time(9, 0), time(12, 0), "Hall B"),
            (course_map["CCE270"].id, ExamType.FINAL.value, date(2026, 6, 19), time(9, 0), time(12, 0), "Hall A"),
        ]
        for cid, etype, edate, start, end, loc in exam_data:
            section = await section_for(cid, current_semester)
            db.add(
                Exam(
                    section_id=section.id,
                    exam_type=etype,
                    exam_date=edate,
                    start_time=start,
                    end_time=end,
                    location=loc,
                )
            )
        await db.flush()

        print("Seeding tuition fees...")
        for dept in departments:
            db.add(
                TuitionFee(
                    department_id=dept.id,
                    academic_year="2025-2026",
                    per_credit_fee=250.00,
                    registration_fee=500.00,
                    description=f"Tuition fees for {dept.name}",
                )
            )
        await db.flush()

        print("Seeding financial records...")
        spring_2026 = semesters_by_name["Spring 2026"]
        for student in students[:2]:
            db.add(
                FinancialRecord(
                    student_id=student.id,
                    semester_id=spring_2026.id,
                    total_amount=4250.00,
                    paid_amount=4250.00,
                    status="paid",
                )
            )
        await db.flush()

        print("Seeding campus locations...")
        locations = [
            CampusLocation(name="Main Library", building="Library Building", floor="1-3", location_type="library", description="University main library with study rooms and computer lab."),
            CampusLocation(name="Engineering Lab 1", building="Engineering Building", floor="2", room_number="201", location_type="lab", description="General purpose engineering lab."),
            CampusLocation(name="Computer Lab 3", building="Science Building", floor="3", room_number="303", location_type="lab", description="AI and Machine Learning lab with GPU workstations."),
            CampusLocation(name="Registrar Office", building="Admin Building", floor="1", room_number="102", location_type="office", description="Student registration and transcript requests."),
            CampusLocation(name="Student Affairs", building="Admin Building", floor="1", room_number="105", location_type="office", description="Student support, clubs, and activities."),
            CampusLocation(name="Cafeteria", building="Student Center", floor="1", location_type="cafeteria", description="Main campus cafeteria open 8AM-6PM."),
            CampusLocation(name="Auditorium", building="Main Building", floor="1", location_type="lecture_hall", description="Capacity 500 seats for lectures and events."),
            CampusLocation(name="Dean's Office - Engineering", building="Engineering Building", floor="3", room_number="301", location_type="office", description="Office of the Dean of Engineering."),
        ]
        db.add_all(locations)
        await db.flush()

        print("Seeding announcements...")
        announcements = [
            Announcement(title="Spring Registration Open", content="Registration for Spring semester is now open. Please register before March 30.", priority="high", expires_at=datetime(2026, 3, 30)),
            Announcement(title="Midterm Exam Schedule Published", content="The midterm examination schedule for Spring has been published. Check the exams section for details.", priority="high", expires_at=datetime(2026, 6, 30)),
            Announcement(title="Library Extended Hours", content="The main library will have extended hours (8AM-10PM) during midterm and final exam periods.", priority="normal", expires_at=datetime(2026, 6, 30)),
            Announcement(title="Career Fair - April", content="Annual career fair will be held on April 25 at the Student Center. All students are welcome.", priority="normal", expires_at=datetime(2026, 4, 25)),
            Announcement(title="Parking Lot Maintenance", content="Parking lot B will be closed for maintenance from April 1-3. Please use lot C.", priority="low", expires_at=datetime(2026, 4, 3)),
        ]
        db.add_all(announcements)
        await db.flush()

        print("Seeding FAQs...")
        faqs = [
            FAQ(question="How do I request a transcript?", answer="Visit the Registrar Office (Admin Building, Room 102) or submit a request through the student portal. Processing takes 3-5 business days.", category="Administrative"),
            FAQ(question="What is the grading scale?", answer="A+/A: 4.0, A-: 3.7, B+: 3.3, B: 3.0, B-: 2.7, C+: 2.3, C: 2.0, C-: 1.7, D+: 1.3, D: 1.0, D-: 0.7, F: 0.0", category="Academic"),
            FAQ(question="How do I add or drop a course?", answer="You can add/drop courses through the student portal during the add/drop period (first 2 weeks of the semester).", category="Registration"),
            FAQ(question="What is the minimum GPA to avoid academic probation?", answer="Students must maintain a cumulative GPA of 2.0 or above. Falling below 2.0 places students on academic probation; persistent low performance can result in suspension, dismissal, or being expelled (kicked out) from the university.", category="Academic"),
            FAQ(question="How do I connect to campus Wi-Fi?", answer="Connect to 'University-WiFi' network. Use your student email and password.", category="IT"),
            FAQ(question="What are the library hours?", answer="Regular hours: Mon-Fri 8AM-8PM, Sat 9AM-5PM.", category="Facilities"),
            FAQ(question="How do I apply for a scholarship?", answer="Scholarship applications (also known as financial aid, tuition assistance, or grants) open each semester. Visit Student Affairs for details on eligibility and how to apply.", category="Financial"),
            FAQ(question="What is the maximum course load per semester?", answer="Full-time students can register for 12-18 credits per semester.", category="Academic"),
            FAQ(question="What happens if I fail a course?", answer="If you fail a course, you'll first get a chance to take a make-up exam during the second session for that course — passing it removes the failure. If you don't pass the second session either, you'll need to register for the course again in a later semester and take it from the start. The retake is a new registration, so you pay tuition for it like any regular course. Contact the Registrar Office for help with second-session scheduling or course re-registration.", category="Academic"),
        ]
        db.add_all(faqs)

        await db.commit()
        print("Seeding complete!")


def main():
    asyncio.run(seed())


if __name__ == "__main__":
    main()
# Suggested demo passwords that pass the new policy:
hash_password("Student1!")    # for students
hash_password("Prof1!")       # for professors — but this is 7 chars, fails length
hash_password("Profess1!")    # bump to 9 chars
hash_password("Admin123!")    # for admin
hash_password("Dean1234!")    # for dean
