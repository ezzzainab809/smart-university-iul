import json
import logging

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.models.course import Course
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.dean import Dean
from app.models.enums import Grade, SemesterType
from app.models.professor import Professor
from app.models.student import Student
from app.services.permission_firewall import FirewallDenied, PermissionContext
from app.services import (
    competency_predictor,
    competency_service,
    curriculum_graph_service,
    dean_service,
    permission_firewall,
    department_head_service,
    professor_service,
    rag_service,
    registration_service,
    student_service,
    university_service,
)

logger = logging.getLogger(__name__)


class FunctionExecutor:
    """Maps agent function calls to business logic."""

    def __init__(
        self,
        db: AsyncSession,
        student_id: int | None = None,
        professor_id: int | None = None,
        dept_head_id: int | None = None,
        dean_id: int | None = None,
    ):
        self.db = db
        self.student_id = student_id
        self.professor_id = professor_id
        self.dept_head_id = dept_head_id
        self.dean_id = dean_id

    def _perm_ctx(self) -> "PermissionContext":
        role = (
            "student" if self.student_id else
            "professor" if self.professor_id else
            "department_head" if self.dept_head_id else
            "dean" if self.dean_id else
            "public"
        )
        return PermissionContext(
            role=role,
            student_id=self.student_id,
            professor_id=self.professor_id,
            dept_head_id=self.dept_head_id,
            dean_id=self.dean_id,
        )

    async def execute(self, function_name: str, arguments: dict) -> str:
        handler = self._FUNCTION_MAP.get(function_name)
        if not handler:
            return json.dumps({"success": False, "error": f"Unknown function: {function_name}"})
        try:
            # Permission Firewall (#3): authorize + scope-bind before execution.
            arguments = await permission_firewall.enforce(
                self._perm_ctx(), self.db, function_name, arguments
            )
            result = await handler(self, arguments)
            return json.dumps(result, default=str)
        except FirewallDenied as e:
            logger.warning("firewall blocked %s: %s", function_name, e.reason)
            return json.dumps({"success": False, "blocked": True, "error": f"Permission denied: {e.reason}"})
        except Exception as e:
            logger.error("Function %s failed: %s", function_name, e)
            return json.dumps({"success": False, "error": str(e)})

    def _require_student(self) -> int:
        if self.student_id is None:
            raise PermissionError("This function requires student authentication. Please log in first.")
        return self.student_id

    async def _get_student(self) -> Student:
        sid = self._require_student()
        result = await self.db.execute(select(Student).where(Student.id == sid))
        student = result.unique().scalar_one_or_none()
        if not student:
            raise ValueError("Student profile not found")
        return student

    # --- Student Functions ---

    async def _get_student_profile(self, args: dict) -> dict:
        student = await self._get_student()
        return {
            "success": True,
            "data": {
                "student_number": student.student_number,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "department": student.department.name if student.department else None,
                "enrollment_year": student.enrollment_year,
                "degree_plan": student.degree_plan.name if student.degree_plan else None,
            },
        }

    async def _get_student_gpa(self, args: dict) -> dict:
        sid = self._require_student()
        gpa = await student_service.calculate_gpa(self.db, sid)
        return {"success": True, "data": gpa}

    async def _get_degree_progress(self, args: dict) -> dict:
        sid = self._require_student()
        progress = await student_service.get_degree_progress(self.db, sid)
        return {"success": True, "data": progress}

    async def _get_student_schedule(self, args: dict) -> dict:
        sid = self._require_student()
        semester = args.get("semester", "")
        schedules = await student_service.get_student_schedule(self.db, sid, semester)
        data = [
            {
                "course_code": s.course.code if s.course else None,
                "course_name": s.course.name if s.course else None,
                "day": s.day_of_week,
                "start_time": str(s.start_time),
                "end_time": str(s.end_time),
                "room": s.room,
                "building": s.building,
                "instructor": s.instructor_name,
            }
            for s in schedules
        ]
        return {"success": True, "data": data}

    async def _get_enrolled_courses(self, args: dict) -> dict:
        sid = self._require_student()
        semester = args.get("semester")
        enrollments = await student_service.get_enrolled_courses(self.db, sid, semester)
        data = []
        for e in enrollments:
            course = await self.db.execute(select(Course).where(Course.id == e.course_id))
            course = course.unique().scalar_one_or_none()
            data.append({
                "course_code": course.code if course else None,
                "course_name": course.name if course else None,
                "semester": e.semester,
                "grade": e.grade,
                "status": e.status,
            })
        return {"success": True, "data": data}

    async def _get_financial_summary(self, args: dict) -> dict:
        sid = self._require_student()
        summary = await student_service.get_financial_summary(self.db, sid)
        return {
            "success": True,
            "data": {
                "total_due": summary["total_due"],
                "total_paid": summary["total_paid"],
                "balance": summary["balance"],
            },
        }

    async def _check_prerequisites(self, args: dict) -> dict:
        sid = self._require_student()
        result = await student_service.check_prerequisites(self.db, sid, args["course_code"])
        return {"success": True, "data": result}

    async def _get_course_recommendations(self, args: dict) -> dict:
        """Curriculum-graph: rank the student's eligible courses by degree
        requirement + how many future courses each unlocks."""
        sid = self._require_student()
        top_n = int(args.get("top_n", 5))
        data = await curriculum_graph_service.recommend_courses(self.db, sid, top_n)
        return {"success": True, "data": data}

    async def _get_graduation_plan(self, args: dict) -> dict:
        """Curriculum-graph: prerequisite-respecting, credit-capped semester
        plan of the student's remaining required courses."""
        sid = self._require_student()
        data = await curriculum_graph_service.min_semester_plan(self.db, sid)
        return {"success": True, "data": data}

    async def _get_prerequisite_tree(self, args: dict) -> dict:
        """Curriculum-graph: direct + transitive prerequisites for a course
        (catalog-level, not student-specific)."""
        data = await curriculum_graph_service.prerequisite_tree(
            self.db, args["course_code"]
        )
        return {"success": True, "data": data}

    async def _get_competency_profile(self, args: dict) -> dict:
        """Competency model: the student's per-domain skill fingerprint,
        recommended specialization, and career alignment."""
        sid = self._require_student()
        data = await competency_service.compute_fingerprint(self.db, sid)
        return {"success": True, "data": data}

    async def _register_for_course(self, args: dict) -> dict:
        sid = self._require_student()
        result = await student_service.register_for_course(
            self.db, sid, args["course_code"], args["semester"]
        )
        return result

    async def _registration_status(self, args: dict) -> dict:
        """Read-only: report whether registration is open for the current
        semester, the window dates, and the student's year-of-study."""
        sid = self._require_student()
        from datetime import datetime as _dt, timezone as _tz
        try:
            sem = await registration_service.get_current_semester(self.db)
        except Exception as e:  # NotFoundError -> nothing marked is_current
            return {
                "success": False,
                "error": "No current semester is set yet. Ask an admin to mark one.",
                "data": {"reason": str(e)},
            }
        year_of_study = await registration_service.get_student_year_of_study(self.db, sid)
        now = _dt.now(_tz.utc)
        registration_open_now = (
            sem.registration_opens_at <= now < sem.registration_closes_at
        )
        return {
            "success": True,
            "data": {
                "semester_name": sem.name,
                "semester_type": sem.type,
                "year": sem.year,
                "start_date": str(sem.start_date),
                "end_date": str(sem.end_date),
                "registration_opens_at": sem.registration_opens_at.isoformat(),
                "registration_closes_at": sem.registration_closes_at.isoformat(),
                "add_drop_closes_at": sem.add_drop_closes_at.isoformat(),
                "registration_open_now": registration_open_now,
                "student_year_of_study": year_of_study,
            },
        }

    async def _list_semesters(self, args: dict) -> dict:
        """Read-only: list every semester in the system with its dates and
        whether it has started / ended / is current. Lets the AI answer
        questions about specific semesters (not just the registration target)."""
        from datetime import date as _date
        semesters = await registration_service.list_semesters(self.db)
        today = _date.today()
        data = [
            {
                "name": s.name,
                "type": s.type,
                "year": s.year,
                "start_date": str(s.start_date),
                "end_date": str(s.end_date),
                "registration_opens_at": s.registration_opens_at.isoformat(),
                "registration_closes_at": s.registration_closes_at.isoformat(),
                "add_drop_closes_at": s.add_drop_closes_at.isoformat(),
                "is_current": s.is_current,
                "has_started": s.start_date <= today,
                "has_ended": s.end_date < today,
                "in_progress": s.start_date <= today <= s.end_date,
            }
            for s in semesters
        ]
        return {"success": True, "data": data, "today": str(today)}

    async def _list_eligible_courses(self, args: dict) -> dict:
        """Read-only: list courses the authenticated student can register for
        in the current semester, with their open sections."""
        sid = self._require_student()
        try:
            eligibles = await registration_service.get_eligible_courses(self.db, sid)
        except Exception as e:
            return {"success": False, "error": str(e)}
        data = []
        for ec in eligibles:
            sections = [
                {
                    "section_id": s.id,
                    "section_code": s.section_code,
                    "instructor": (
                        f"{s.instructor.first_name} {s.instructor.last_name}".strip()
                        if s.instructor else None
                    ),
                    "capacity": s.capacity,
                    "enrolled_count": s.enrolled_count,
                    "seats_left": max(0, s.capacity - s.enrolled_count),
                }
                for s in ec.sections
            ]
            data.append({
                "course_code": ec.course.code,
                "course_name": ec.course.name,
                "credits": ec.course.credits,
                "course_year": ec.course_year,
                "description": ec.course.description,
                "sections": sections,
            })
        return {"success": True, "data": data, "count": len(data)}

    async def _drop_course(self, args: dict) -> dict:
        sid = self._require_student()
        result = await student_service.drop_course(
            self.db, sid, args["course_code"], args["semester"]
        )
        return result

    async def _register_for_sections(self, args: dict) -> dict:
        """Section-aware registration. Caller (the AI) must have already
        confirmed with the student before invoking this — see the
        REGISTRATION FLOW rule in the system prompt."""
        sid = self._require_student()
        section_ids = args.get("section_ids") or []
        if not section_ids:
            return {"success": False, "error": "No section_ids provided."}

        # Server-side safety net: agents sometimes pass section_ids that they
        # remembered from earlier conversation turns and aren't actually
        # eligible. Re-check against the current eligibility list and reject
        # with a clear, AI-readable error before hitting validate_cart.
        eligibles = await registration_service.get_eligible_courses(self.db, sid)
        valid_ids = {s.id for ec in eligibles for s in ec.sections}
        invalid = [int(x) for x in section_ids if int(x) not in valid_ids]
        if invalid:
            sample = ", ".join(
                f"{ec.course.code}:{s.id}" for ec in eligibles for s in ec.sections
            ) or "(none — no eligible courses right now)"
            return {
                "success": False,
                "error": (
                    f"section_ids {invalid} are not in the current eligible set "
                    f"(they may be from a past semester or hallucinated). Call "
                    f"list_eligible_courses to get the real IDs. Valid: {sample}"
                ),
                "invalid_section_ids": invalid,
                "valid_section_ids": sorted(valid_ids),
            }

        try:
            enrollments = await registration_service.register(
                self.db, sid, [int(x) for x in section_ids]
            )
        except Exception as e:
            return {"success": False, "error": str(e)}

        data = []
        total_credits = 0
        for e in enrollments:
            course = e.section.course if e.section else None
            if course:
                data.append({
                    "enrollment_id": e.id,
                    "course_code": course.code,
                    "course_name": course.name,
                    "section_code": e.section.section_code,
                    "credits": course.credits,
                })
                total_credits += course.credits
        return {
            "success": True,
            "enrolled": data,
            "total_credits": total_credits,
        }

    async def _register_for_courses(self, args: dict) -> dict:
        """Course-code based registration: caller passes course CODES (e.g.
        'CCE410'), executor resolves them to the first non-full eligible
        section. This is the preferred chat-based path — LLMs handle course
        codes reliably but routinely hallucinate integer section_ids."""
        sid = self._require_student()
        course_codes = args.get("course_codes") or []
        if not course_codes:
            return {"success": False, "error": "No course_codes provided."}

        # Normalize to upper-case for matching
        wanted = [c.strip().upper() for c in course_codes if c and c.strip()]

        # Pull the fresh eligible list and pick the first non-full section
        # for each requested course.
        eligibles = await registration_service.get_eligible_courses(self.db, sid)
        by_code = {ec.course.code.upper(): ec for ec in eligibles}

        section_ids: list[int] = []
        resolution: list[dict] = []
        unmatched: list[str] = []
        for code in wanted:
            ec = by_code.get(code)
            if not ec:
                unmatched.append(code)
                continue
            open_sec = next(
                (s for s in ec.sections if s.capacity - s.enrolled_count > 0),
                None,
            )
            if not open_sec:
                unmatched.append(f"{code} (all sections full)")
                continue
            section_ids.append(open_sec.id)
            resolution.append({
                "course_code": ec.course.code,
                "section_code": open_sec.section_code,
                "section_id": open_sec.id,
                "credits": ec.course.credits,
            })

        if unmatched:
            available = ", ".join(by_code.keys()) or "(none)"
            return {
                "success": False,
                "error": (
                    f"Could not resolve: {', '.join(unmatched)}. "
                    f"Currently eligible courses: {available}."
                ),
                "unmatched": unmatched,
            }

        try:
            enrollments = await registration_service.register(
                self.db, sid, section_ids
            )
        except Exception as e:
            return {"success": False, "error": str(e)}

        data = []
        total_credits = 0
        for e in enrollments:
            course = e.section.course if e.section else None
            if course:
                data.append({
                    "enrollment_id": e.id,
                    "course_code": course.code,
                    "course_name": course.name,
                    "section_code": e.section.section_code,
                    "credits": course.credits,
                })
                total_credits += course.credits
        return {
            "success": True,
            "enrolled": data,
            "resolved_sections": resolution,
            "total_credits": total_credits,
        }

    async def _drop_enrollment(self, args: dict) -> dict:
        """Drop a specific enrollment by its enrollment_id (preferred over
        the legacy drop_course which takes course_code + semester strings).
        Caller must have already confirmed with the student."""
        sid = self._require_student()
        try:
            await registration_service.drop(self.db, sid, args["enrollment_id"])
        except Exception as e:
            return {"success": False, "error": str(e)}
        return {"success": True, "enrollment_id": args["enrollment_id"]}

    async def _get_upcoming_exams(self, args: dict) -> dict:
        from datetime import date as _date

        sid = self._require_student()
        exams = await student_service.get_student_exams(self.db, sid)
        today = _date.today()
        data = [
            {
                "course_code": e.course.code if e.course else None,
                "course_name": e.course.name if e.course else None,
                "exam_type": e.exam_type,
                "date": str(e.exam_date),
                "start_time": str(e.start_time),
                "end_time": str(e.end_time),
                "location": e.location,
                "is_past": e.exam_date < today,
            }
            for e in exams
        ]
        return {"success": True, "data": data}

    async def _get_available_courses(self, args: dict) -> dict:
        """Curriculum-graph: courses the student is eligible to take right now."""
        sid = self._require_student()
        data = await curriculum_graph_service.get_available_courses(self.db, sid)
        return {"success": True, "data": data}

    async def _get_graduation_path(self, args: dict) -> dict:
        """Curriculum-graph: prerequisite-aware minimum-semesters graduation forecast."""
        sid = self._require_student()
        data = await curriculum_graph_service.get_graduation_path(self.db, sid)
        return {"success": True, "data": data}

    async def _get_course_recommendations(self, args: dict) -> dict:
        """Curriculum-graph: ranked next-course recommendations (eligible frontier
        scored by degree requirement + structural leverage + competency fit)."""
        sid = self._require_student()
        limit = int(args.get("limit") or 5)
        data = await curriculum_graph_service.get_course_recommendations(
            self.db, sid, limit=limit
        )
        return {"success": True, "data": data}

    async def _get_competency_profile(self, args: dict) -> dict:
        """Competency model: skill fingerprint + specialization/career recommendation."""
        sid = self._require_student()
        fp = await competency_service.get_skill_fingerprint(self.db, sid)
        rec = await competency_service.get_recommendation(self.db, sid)
        return {
            "success": True,
            "data": {
                "top_skills": fp["top_skills"],
                "domains": fp["domains"],
                "recommended_specialization": rec["recommended_specialization"],
                "specializations": rec["specializations"],
                "career_alignment": rec["career_alignment"],
            },
        }

    async def _get_at_risk_assessment(self, args: dict) -> dict:
        """Competency model: explainable at-risk assessment + graduation readiness."""
        sid = self._require_student()
        risk = await competency_predictor.predict_at_risk(self.db, sid)
        readiness = await competency_predictor.graduation_readiness(self.db, sid)
        return {"success": True, "data": {"risk": risk, "graduation_readiness": readiness}}

    # --- University Functions ---

    async def _search_courses(self, args: dict) -> dict:
        courses = await university_service.search_courses(
            self.db, args["query"], args.get("department_id")
        )
        data = [
            {
                "course_id": c.id,
                "code": c.code,
                "name": c.name,
                "credits": c.credits,
                "department": c.department.name if c.department else None,
                "offered_seasons": [s.season for s in (c.offered_seasons or [])],
                "instructor": (
                    f"{c.instructor.title or ''} {c.instructor.first_name} {c.instructor.last_name}".strip()
                    if c.instructor else None
                ),
            }
            for c in courses
        ]
        return {"success": True, "data": data}

    async def _get_course_details(self, args: dict) -> dict:
        course = None
        if "course_code" in args and args["course_code"]:
            result = await self.db.execute(
                select(Course)
                .where(Course.code == args["course_code"])
                .options(selectinload(Course.prerequisites))
            )
            course = result.unique().scalar_one_or_none()
        elif "course_id" in args and args["course_id"]:
            course = await university_service.get_course(self.db, args["course_id"])

        if not course:
            return {"success": False, "error": "Course not found. Please check the course code or ID."}

        prereqs = []
        for p in course.prerequisites:
            if p.prerequisite_course:
                prereqs.append({
                    "code": p.prerequisite_course.code,
                    "name": p.prerequisite_course.name,
                })

        instructor_name = None
        if course.instructor:
            title = course.instructor.title or ""
            full_name = f"{course.instructor.first_name} {course.instructor.last_name}".strip()
            instructor_name = f"{title} {full_name}".strip() if title else full_name

        return {
            "success": True,
            "data": {
                "course_id": course.id,
                "code": course.code,
                "name": course.name,
                "description": course.description,
                "credits": course.credits,
                "department": course.department.name if course.department else None,
                "offered_seasons": [s.season for s in (course.offered_seasons or [])],
                "instructor": instructor_name,
                "prerequisites": prereqs,
            },
        }

    async def _get_department_info(self, args: dict) -> dict:
        def _head_name(d: Department) -> str | None:
            if d.head is None:
                return None
            return f"{d.head.first_name} {d.head.last_name}".strip()

        # List all departments, optionally filtered by faculty name
        if not args.get("department_id") and not args.get("name"):
            faculty_filter = args.get("faculty")
            departments = await university_service.get_all_departments(self.db)
            if faculty_filter:
                departments = [
                    d for d in departments
                    if d.faculty and faculty_filter.lower() in d.faculty.name.lower()
                ]
            data = [
                {
                    "department_id": d.id,
                    "name": d.name,
                    "code": d.code,
                    "faculty": d.faculty.name if d.faculty else None,
                    "head_of_department": _head_name(d),
                    "building": d.building,
                    "summary": (d.about.split(". ")[0] + ".") if d.about else None,
                }
                for d in departments
            ]
            return {"success": True, "data": data}

        dept = None
        if args.get("department_id"):
            dept = await university_service.get_department(self.db, args["department_id"])
        elif args.get("name"):
            query = args["name"].strip()
            result = await self.db.execute(
                select(Department).where(
                    or_(
                        Department.code.ilike(query),
                        Department.name.ilike(f"%{query}%"),
                    )
                )
            )
            dept = result.unique().scalars().first()

        if not dept:
            return {"success": False, "error": "Department not found."}

        return {
            "success": True,
            "data": {
                "department_id": dept.id,
                "name": dept.name,
                "code": dept.code,
                "about": dept.about,
                "faculty": dept.faculty.name if dept.faculty else None,
                "head_of_department": _head_name(dept),
                "building": dept.building,
                "contact_email": dept.contact_email,
                "contact_phone": dept.contact_phone,
            },
        }

    async def _get_campus_locations(self, args: dict) -> dict:
        locations = await university_service.get_campus_locations(
            self.db, args.get("location_type")
        )
        data = [
            {
                "name": loc.name,
                "building": loc.building,
                "floor": loc.floor,
                "room_number": loc.room_number,
                "type": loc.location_type,
                "description": loc.description,
                "directions": loc.directions_text,
            }
            for loc in locations
        ]
        return {"success": True, "data": data}

    async def _get_announcements(self, args: dict) -> dict:
        if self.student_id is None:
            return {
                "success": False,
                "error": "Announcements are only available for student sessions",
            }
        scope = await university_service.build_announcement_scope_for_student(
            self.db, self.student_id
        )
        announcements = await university_service.get_announcements(self.db, scope)
        data = [
            {
                "title": a.title,
                "content": a.content,
                "department": a.department.name if a.department else "University-wide",
                "priority": a.priority,
                "created_at": str(a.created_at),
                "expires_at": str(a.expires_at) if a.expires_at else None,
            }
            for a in announcements
        ]
        return {"success": True, "data": data}

    async def _get_exam_schedule(self, args: dict) -> dict:
        exams = await university_service.get_exams(
            self.db, args.get("course_id"), args.get("semester")
        )
        data = [
            {
                "course_code": e.course.code if e.course else None,
                "course_name": e.course.name if e.course else None,
                "exam_type": e.exam_type,
                "date": str(e.exam_date),
                "start_time": str(e.start_time),
                "end_time": str(e.end_time),
                "location": e.location,
            }
            for e in exams
        ]
        return {"success": True, "data": data}

    async def _search_faq(self, args: dict) -> dict:
        faqs = await university_service.search_faqs(self.db, args["query"])
        data = [
            {
                "question": f.question,
                "answer": f.answer,
                "category": f.category,
            }
            for f in faqs
        ]
        return {"success": True, "data": data}

    # --- RAG Function ---

    async def _search_knowledge_base(self, args: dict) -> dict:
        # Build a scope so the visibility filter on rag_embeddings only
        # surfaces chunks this caller is allowed to read. Students get a
        # narrow scope; non-student sessions (professor / dept head / dean /
        # admin) currently bypass scoping and see everything — tighten later
        # if you want per-role document targeting.
        if self.student_id is not None:
            scope = await university_service.build_announcement_scope_for_student(
                self.db, self.student_id
            )
        else:
            scope = university_service.AnnouncementScope(role="admin", user_id=0)

        results = await rag_service.similarity_search(
            self.db, args["query"], scope
        )
        # Drop chunks below the configured minimum relevance score before
        # passing them to generation. The floor (settings.RAG_MIN_SCORE) is
        # tuned low for cross-lingual retrieval; the agent's grounding rule +
        # language rule prevent hallucination from any noisy chunks that slip
        # through.
        relevant = [r for r in results if r["score"] > settings.RAG_MIN_SCORE]
        if not relevant:
            return {
                "success": True,
                "found": False,
                "message": "No relevant information found in the knowledge base.",
            }
        return {"success": True, "found": True, "data": relevant}



    # --- Professor Functions ---

    def _require_professor(self) -> int:
        if self.professor_id is None:
            raise PermissionError("This function requires professor authentication. Please log in first.")
        return self.professor_id

    async def _get_professor_profile(self, args: dict) -> dict:
        pid = self._require_professor()
        prof = await professor_service.get_professor_profile(self.db, pid)
        return {
            "success": True,
            "data": {
                "employee_id": prof.employee_id,
                "first_name": prof.first_name,
                "last_name": prof.last_name,
                "title": prof.title,
                "specialization": prof.specialization,
                "department": prof.department.name if prof.department else None,
            },
        }

    async def _get_professor_courses(self, args: dict) -> dict:
        pid = self._require_professor()
        semester = SemesterType(args["semester"]) if args.get("semester") else None
        courses = await professor_service.get_professor_courses(self.db, pid, semester)
        data = [
            {
                "code": c.code,
                "name": c.name,
                "credits": c.credits,
                "offered_seasons": [s.season for s in (c.offered_seasons or [])],
            }
            for c in courses
        ]
        return {"success": True, "data": data}

    async def _get_course_students(self, args: dict) -> dict:
        pid = self._require_professor()
        semester = SemesterType(args["semester"])
        students = await professor_service.get_course_students(self.db, args["course_id"], semester)
        return {"success": True, "data": students}

    async def _update_student_grade(self, args: dict) -> dict:
        pid = self._require_professor()
        grade = Grade(args["grade"])
        enrollment = await professor_service.update_student_grade(self.db, args["enrollment_id"], grade, pid)
        return {
            "success": True,
            "data": {"enrollment_id": enrollment.id, "grade": enrollment.grade},
        }

    async def _get_student_academic_info(self, args: dict) -> dict:
        pid = self._require_professor()
        info = await professor_service.get_student_academic_info(self.db, args["student_id"])
        return {"success": True, "data": info}

    # --- Department Head Functions ---

    def _require_dept_head(self) -> int:
        if self.dept_head_id is None:
            raise PermissionError("This function requires department head authentication. Please log in first.")
        return self.dept_head_id

    async def _get_department_statistics(self, args: dict) -> dict:
        dhid = self._require_dept_head()
        dept_head = await department_head_service.get_department_head_by_user_id(self.db, dhid)
        stats = await department_head_service.get_department_statistics(self.db, dept_head.department_id)
        return {"success": True, "data": stats}

    async def _get_department_professors(self, args: dict) -> dict:
        dhid = self._require_dept_head()
        dept_head = await department_head_service.get_department_head_by_user_id(self.db, dhid)
        profs = await department_head_service.get_department_professors(self.db, dept_head.department_id)
        return {"success": True, "data": profs}

    async def _get_department_courses(self, args: dict) -> dict:
        dhid = self._require_dept_head()
        dept_head = await department_head_service.get_department_head_by_user_id(self.db, dhid)
        courses = await department_head_service.get_department_courses(self.db, dept_head.department_id)
        return {"success": True, "data": courses}

    async def _create_department_announcement(self, args: dict) -> dict:
        dhid = self._require_dept_head()
        dept_head = await department_head_service.get_department_head_by_user_id(self.db, dhid)
        announcement = await department_head_service.create_department_announcement(
            self.db,
            dept_head.department_id,
            args["title"],
            args["content"],
            args.get("priority", "normal"),
        )
        return {"success": True, "data": announcement}

    # --- Dean Functions ---

    def _require_dean(self) -> int:
        if self.dean_id is None:
            raise PermissionError("This function requires dean authentication. Please log in first.")
        return self.dean_id

    async def _get_faculty_statistics(self, args: dict) -> dict:
        did = self._require_dean()
        dean = await dean_service.get_dean_by_user_id(self.db, did)
        stats = await dean_service.get_faculty_statistics(self.db, dean.faculty_id)
        return {"success": True, "data": stats}

    async def _get_faculty_departments(self, args: dict) -> dict:
        did = self._require_dean()
        dean = await dean_service.get_dean_by_user_id(self.db, did)
        depts = await dean_service.get_faculty_departments(self.db, dean.faculty_id)
        return {"success": True, "data": depts}

    async def _get_faculty_department_heads(self, args: dict) -> dict:
        did = self._require_dean()
        dean = await dean_service.get_dean_by_user_id(self.db, did)
        heads = await dean_service.get_faculty_department_heads(self.db, dean.faculty_id)
        return {"success": True, "data": heads}

    async def _assign_department_head(self, args: dict) -> dict:
        did = self._require_dean()
        dean = await dean_service.get_dean_by_user_id(self.db, did)
        # Scope-bound (Permission Firewall): a dean may only assign a head to a
        # department within their own faculty.
        result = await dean_service.assign_department_head(
            self.db, args["department_id"], args["dept_head_id"],
            faculty_id=dean.faculty_id,
        )
        return {"success": True, "data": result}

    async def _create_faculty_announcement(self, args: dict) -> dict:
        did = self._require_dean()
        dean = await dean_service.get_dean_by_user_id(self.db, did)
        announcement = await dean_service.create_faculty_announcement(
            self.db,
            dean.faculty_id,
            args["title"],
            args["content"],
            args.get("priority", "normal"),
        )
        return {"success": True, "data": announcement}

    _FUNCTION_MAP = {
        # Student functions
        "get_student_profile": _get_student_profile,
        "get_student_gpa": _get_student_gpa,
        "get_degree_progress": _get_degree_progress,
        "get_student_schedule": _get_student_schedule,
        "get_enrolled_courses": _get_enrolled_courses,
        "get_financial_summary": _get_financial_summary,
        "check_prerequisites": _check_prerequisites,
        # Curriculum-graph functions
        "get_course_recommendations": _get_course_recommendations,
        "get_graduation_plan": _get_graduation_plan,
        "get_prerequisite_tree": _get_prerequisite_tree,
        "get_competency_profile": _get_competency_profile,
        # Registration WRITE tools intentionally disabled — chat-driven
        # registration was unreliable (LLM hallucinates section IDs and
        # tool-call errors), and the Registration page UI is the source of
        # truth. The AI keeps its READ-ONLY view via the tools below.
        "registration_status": _registration_status,
        "list_semesters": _list_semesters,
        "list_eligible_courses": _list_eligible_courses,
        "get_upcoming_exams": _get_upcoming_exams,
        "get_available_courses": _get_available_courses,
        "get_graduation_path": _get_graduation_path,
        "get_course_recommendations": _get_course_recommendations,
        "get_competency_profile": _get_competency_profile,
        "get_at_risk_assessment": _get_at_risk_assessment,
        # University functions
        "search_courses": _search_courses,
        "get_course_details": _get_course_details,
        "get_department_info": _get_department_info,
        "get_campus_locations": _get_campus_locations,
        "get_announcements": _get_announcements,
        "get_exam_schedule": _get_exam_schedule,
        "search_faq": _search_faq,
        # RAG function
        "search_knowledge_base": _search_knowledge_base,
        # Professor functions
        "get_professor_profile": _get_professor_profile,
        "get_professor_courses": _get_professor_courses,
        "get_course_students": _get_course_students,
        "update_student_grade": _update_student_grade,
        "get_student_academic_info": _get_student_academic_info,
        # Department Head functions
        "get_department_statistics": _get_department_statistics,
        "get_department_professors": _get_department_professors,
        "get_department_courses": _get_department_courses,
        "create_department_announcement": _create_department_announcement,
        # Dean functions
        "get_faculty_statistics": _get_faculty_statistics,
        "get_faculty_departments": _get_faculty_departments,
        "get_faculty_department_heads": _get_faculty_department_heads,
        "assign_department_head": _assign_department_head,
        "create_faculty_announcement": _create_faculty_announcement,
    }
