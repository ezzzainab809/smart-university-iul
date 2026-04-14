import json
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.course import Course
from app.models.department import Department
from app.models.student import Student
from app.services import rag_service, student_service, university_service

logger = logging.getLogger(__name__)


class FunctionExecutor:
    """Maps agent function calls to business logic. Receives the Student PK directly."""

    def __init__(self, db: AsyncSession, student_id: int | None):
        self.db = db
        self.student_id = student_id  # This is Student table PK, not user_id

    async def execute(self, function_name: str, arguments: dict) -> str:
        handler = self._FUNCTION_MAP.get(function_name)
        if not handler:
            return json.dumps({"success": False, "error": f"Unknown function: {function_name}"})
        try:
            result = await handler(self, arguments)
            return json.dumps(result, default=str)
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
        student = result.scalar_one_or_none()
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
            course = course.scalar_one_or_none()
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

    async def _register_for_course(self, args: dict) -> dict:
        sid = self._require_student()
        result = await student_service.register_for_course(
            self.db, sid, args["course_code"], args["semester"]
        )
        return result

    async def _drop_course(self, args: dict) -> dict:
        sid = self._require_student()
        result = await student_service.drop_course(
            self.db, sid, args["course_code"], args["semester"]
        )
        return result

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
                "semester_offered": c.semester_offered,
            }
            for c in courses
        ]
        return {"success": True, "data": data}

    async def _get_course_details(self, args: dict) -> dict:
        course = None
        if "course_code" in args and args["course_code"]:
            result = await self.db.execute(
                select(Course).where(Course.code == args["course_code"])
            )
            course = result.scalar_one_or_none()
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

        return {
            "success": True,
            "data": {
                "course_id": course.id,
                "code": course.code,
                "name": course.name,
                "description": course.description,
                "credits": course.credits,
                "department": course.department.name if course.department else None,
                "semester_offered": course.semester_offered,
                "prerequisites": prereqs,
            },
        }

    async def _get_department_info(self, args: dict) -> dict:
        # If no args provided, return all departments
        if not args.get("department_id") and not args.get("name"):
            departments = await university_service.get_all_departments(self.db)
            data = [
                {
                    "department_id": d.id,
                    "name": d.name,
                    "code": d.code,
                    "head_of_department": d.head_of_department,
                    "building": d.building,
                }
                for d in departments
            ]
            return {"success": True, "data": data}

        dept = None
        if args.get("department_id"):
            dept = await university_service.get_department(self.db, args["department_id"])
        elif args.get("name"):
            result = await self.db.execute(
                select(Department).where(Department.name.ilike(f"%{args['name']}%"))
            )
            dept = result.scalar_one_or_none()

        if not dept:
            return {"success": False, "error": "Department not found."}

        return {
            "success": True,
            "data": {
                "department_id": dept.id,
                "name": dept.name,
                "code": dept.code,
                "description": dept.description,
                "head_of_department": dept.head_of_department,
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
        announcements = await university_service.get_announcements(self.db)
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
        results = await rag_service.similarity_search(self.db, args["query"])
        relevant = [r for r in results if r["score"] > 0.5]
        if not relevant:
            return {
                "success": True,
                "found": False,
                "message": "No relevant information found in the knowledge base for this query.",
            }
        return {
            "success": True,
            "found": True,
            "results": [
                {
                    "content": r["content"],
                    "source": r["source"],
                    "relevance": round(r["score"], 3),
                }
                for r in relevant
            ],
        }

    _FUNCTION_MAP = {
        "get_student_profile": _get_student_profile,
        "get_student_gpa": _get_student_gpa,
        "get_degree_progress": _get_degree_progress,
        "get_student_schedule": _get_student_schedule,
        "get_enrolled_courses": _get_enrolled_courses,
        "get_financial_summary": _get_financial_summary,
        "check_prerequisites": _check_prerequisites,
        "register_for_course": _register_for_course,
        "drop_course": _drop_course,
        "search_courses": _search_courses,
        "get_course_details": _get_course_details,
        "get_department_info": _get_department_info,
        "get_campus_locations": _get_campus_locations,
        "get_announcements": _get_announcements,
        "get_exam_schedule": _get_exam_schedule,
        "search_faq": _search_faq,
        "search_knowledge_base": _search_knowledge_base,
    }
