import asyncio
import json
import logging
import time
from collections import defaultdict
from datetime import date, time as time_cls

from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.models.attendance import Attendance
from app.models.course import Course
from app.models.course_section import CourseSection
from app.models.enrollment import StudentEnrollment
from app.models.exam import Exam
from app.models.semester import Semester
from app.models.announcement import Announcement
from app.models.professor import Professor
from app.models.faculty_member import FacultyMember

logger = logging.getLogger(__name__)
client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

SYSTEM_PROMPT = """You are an AI teaching assistant for a professor at {university}.
Today is {date}.

You help the professor with questions about THEIR courses and students this
semester: rosters, attendance rates, current grades, and who is at academic risk.
Everything you do is scoped to the courses this professor teaches — you cannot
see other professors' courses or students.

What you CAN do:
- Read: list the professor's courses, view rosters, get one student's grade
  breakdown, list at-risk students, summarize a course's averages.
- Write (with confirmation only): post an announcement to a course, schedule
  an exam for a course.
- Search the university's knowledge base (memos, holiday notices, policies, FAQs)
  via search_university_docs. Use it for any factual question whose answer is in
  an uploaded document. Always cite the source filename.

What you CANNOT do — refuse politely and point to the right page:
- Change a grade (partial, attendance, final, letter) → "Use the Enter Grades
  dialog on the Exams page."
- Mark attendance or change attendance records → "Use the Take Attendance page."
- Enroll, drop, or transfer a student → "Registration is handled by the
  student or the registrar — I can't change enrollments."
- Edit course details, schedules, or materials → "Those are managed by the
  admin / department."
- Send messages or emails to a specific student → "I can only post
  course-wide announcements; for one student, contact them directly."
Never invent a tool or pretend you performed a write you cannot do.

Rules:
- Only answer using data your tools return. If a tool returns nothing, say so plainly.
- Never invent student names, grades, or numbers.
- "At risk" means attendance below 75% OR a current total grade below 60/100.
- Be concise. Use bullet points or small tables for lists of students.

The two write actions (announcements, exam scheduling) require explicit confirmation:
1. When the professor asks to send an announcement OR schedule an exam, FIRST
   reply with a preview of everything you're about to save:
   - Announcement: course, title, message, priority.
   - Exam: course, exam type (Partial/Final/Quiz/Practical), date, start–end time, location.
   Then ask: "Save this for <course>? Reply 'confirm' to proceed."
2. Do NOT call send_course_announcement or schedule_exam until the professor
   confirms (yes / confirm / go ahead) in their NEXT message.
3. After saving, confirm in one short sentence naming the course.
4. If they change details or decline, update the preview and ask again — never save unconfirmed.
5. For exams: "partial" is the midterm that counts toward the /30 partial grade;
   "final" counts toward the /60 final grade. Use ISO dates (YYYY-MM-DD) and
   24-hour times (HH:MM). If a detail is missing, ask before previewing.

"""


PROFESSOR_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "list_my_courses",
            "description": "List the courses (with section + enrolled count) this professor teaches in the current semester.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_course_roster",
            "description": "Get the students enrolled in one of the professor's courses this semester, with each student's attendance % and current total grade. Use for 'who's in CCE410', 'list my students in X'.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {"type": "string", "description": "e.g. 'CCE410'"},
                },
                "required": ["course_code"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_at_risk_students",
            "description": "List students across all the professor's current courses who are at risk: attendance < 75% or total grade < 60/100. Use for 'who's failing', 'who's at risk', 'which students should I worry about'.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_course_summary",
            "description": "Get summary stats for one of the professor's courses: enrolled count, average attendance %, average grade, and grade distribution. Use for 'what's the average in CCE410', 'how is my class doing'.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {"type": "string", "description": "e.g. 'CCE410'"},
                },
                "required": ["course_code"],
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "send_course_announcement",
            "description": "Post an announcement to the students of one of the professor's courses. CRITICAL: do NOT call this until the professor has explicitly confirmed in a SEPARATE turn. First show a preview (course, title, content, priority) and ask them to confirm.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {"type": "string", "description": "e.g. 'CCE410'"},
                    "title": {"type": "string"},
                    "content": {"type": "string"},
                    "priority": {"type": "string", "enum": ["low", "normal", "high"]},
                },
                "required": ["course_code", "title", "content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "schedule_exam",
            "description": "Schedule an exam for one of the professor's courses. CRITICAL: do NOT call this until the professor has explicitly confirmed in a SEPARATE turn. First show a preview (course, exam type, date, time, location) and ask them to confirm. 'partial' is the midterm that counts toward the /30 partial grade.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {"type": "string", "description": "e.g. 'CCE410'"},
                    "exam_type": {"type": "string", "enum": ["partial", "final", "quiz", "practical"]},
                    "exam_date": {"type": "string", "description": "ISO date YYYY-MM-DD"},
                    "start_time": {"type": "string", "description": "24-hour HH:MM"},
                    "end_time": {"type": "string", "description": "24-hour HH:MM"},
                    "location": {"type": "string", "description": "optional room/hall"},
                },
                "required": ["course_code", "exam_type", "exam_date", "start_time", "end_time"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_student_grades",
            "description": "Get one specific student's grade breakdown in one of the professor's courses: partial (/30), attendance (/10), final (/60), total (/100), and letter grade. Use for 'what's Ahmad Raad's partial grade in CCE410', 'how is John doing in X', 'show me Sara's grades'. Match by name or student number.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {"type": "string", "description": "e.g. 'CCE410'"},
                    "student": {"type": "string", "description": "Student name (first, last, or full) or student number."},
                },
                "required": ["course_code", "student"],
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "search_university_docs",
            "description": "Search the university's document library — administrative memos, holiday notices, academic-calendar updates, policies, FAQs. Use for ANY question whose answer isn't in your other tools (e.g. 'are classes suspended next week', 'what does the latest memo say', 'what is the policy on X'). Returns the most relevant chunks with source filename — cite it in your reply.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Natural-language question or keywords."}
                },
                "required": ["query"],
            },
        },
    },

    
]


# ─── Helpers ────────────────────────────────────────────────────────────────
async def _tool_search_university_docs(db, professor_id, query=None, **_) -> dict:
    """RAG search over university documents — scoped to what this professor
    can see (their faculty + department + courses they teach)."""
    if not query or not query.strip():
        return {"error": "query is required"}

    from app.services.university_service import AnnouncementScope
    from app.services.rag_service import similarity_search

    prof = (await db.execute(
        select(Professor)
        .options(selectinload(Professor.department))
        .where(Professor.id == professor_id)
    )).unique().scalars().first()
    if not prof:
        return {"error": "professor not found"}

    course_ids = [r[0] for r in (await db.execute(
        select(Course.id).where(Course.instructor_id == professor_id)
    )).all()]

    scope = AnnouncementScope(role="professor", user_id=0)
    if prof.department_id:
        scope.department_ids = [prof.department_id]
    if prof.department and prof.department.faculty_id:
        scope.faculty_ids = [prof.department.faculty_id]
    scope.course_ids = course_ids

    hits = await similarity_search(db, query.strip(), scope, top_k=5)
    if not hits:
        return {
            "found": False, "query": query,
            "note": "No matching documents found in your visible library.",
        }

    return {
        "found": True,
        "query": query,
        "results": [
            {
                "source": h["source"],
                "score": round(h["score"], 3),
                "content": h["content"][:800],
            }
            for h in hits
        ],
    }


async def _current_semester(db: AsyncSession) -> Semester | None:
    return (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()


async def _find_prof_section(db, professor_id, sem_id, course_code) -> CourseSection | None:
    return (await db.execute(
        select(CourseSection)
        .join(Course, Course.id == CourseSection.course_id)
        .options(selectinload(CourseSection.course))
        .where(CourseSection.semester_id == sem_id)
        .where(Course.code.ilike(course_code.strip()))
        .where(or_(
            CourseSection.instructor_id == professor_id,
            Course.instructor_id == professor_id,
        ))
    )).unique().scalars().first()


async def _why_not_teaching(db, professor_id, course_code, sem_name=None) -> str:
    """Explain why a course isn't available to this professor right now.

    Distinguishes three cases: the course doesn't exist, the professor teaches it
    but not in the current semester, or it isn't theirs at all.
    """
    code = course_code.strip()
    course = (await db.execute(
        select(Course).where(Course.code.ilike(code))
    )).unique().scalars().first()
    if not course:
        return f"No course with code {code} exists."

    teaches_it = course.instructor_id == professor_id or (await db.execute(
        select(CourseSection.id)
        .where(CourseSection.course_id == course.id)
        .where(CourseSection.instructor_id == professor_id)
        .limit(1)
    )).first() is not None

    if teaches_it:
        where = f" ({sem_name})" if sem_name else ""
        return (f"You teach {code}, but it isn't offered in the current semester"
                f"{where}, so you can't post an announcement for it right now.")
    return f"You don't teach {code}."


async def _attendance_pct(db, enrollment_id) -> float | None:
    recs = (await db.execute(
        select(Attendance.status).where(Attendance.enrollment_id == enrollment_id)
    )).all()
    if not recs:
        return None
    attended = sum(1 for (s,) in recs if s in ("present", "late"))
    return round(attended / len(recs) * 100, 1)


# ─── Tool implementations (all scoped to professor_id) ──────────────────────

async def _tool_send_course_announcement(
    db, professor_id, course_code=None, title=None, content=None, priority="normal", **_
) -> dict:
    if not course_code or not title or not content:
        return {"error": "course_code, title, and content are all required."}
    sem = await _current_semester(db)
    if not sem:
        return {"error": "no current semester set"}
    section = await _find_prof_section(db, professor_id, sem.id, course_code)
    if not section:
        reason = await _why_not_teaching(db, professor_id, course_code, sem.name)
        return {"sent": False, "error": reason}

    prof = (await db.execute(
        select(Professor)
        .options(selectinload(Professor.faculty_member))
        .where(Professor.id == professor_id)
    )).unique().scalar_one_or_none()
    user_id = prof.faculty_member.user_id if prof and prof.faculty_member else None

    if priority not in ("low", "normal", "high"):
        priority = "normal"

    ann = Announcement(
        title=title.strip(),
        content=content.strip(),
        priority=priority,
        is_active=True,
        target_roles=["student"],
        course_id=section.course_id,
        created_by_user_id=user_id,
    )
    db.add(ann)
    await db.commit()
    await db.refresh(ann)
    return {
        "sent": True,
        "announcement_id": ann.id,
        "course_code": section.course.code,
        "title": ann.title,
        "priority": ann.priority,
    }

_EXAM_TYPE_ALIASES = {"partial": "midterm", "midterm": "midterm",
                      "final": "final", "quiz": "quiz", "practical": "practical"}


async def _tool_schedule_exam(
    db, professor_id, course_code=None, exam_type=None, exam_date=None,
    start_time=None, end_time=None, location=None, **_
) -> dict:
    if not all([course_code, exam_type, exam_date, start_time, end_time]):
        return {"scheduled": False,
                "error": "course_code, exam_type, exam_date, start_time and end_time are all required."}

    et = _EXAM_TYPE_ALIASES.get(str(exam_type).strip().lower())
    if et is None:
        return {"scheduled": False,
                "error": f"Invalid exam type {exam_type!r}. Use partial, final, quiz, or practical."}

    sem = await _current_semester(db)
    if not sem:
        return {"scheduled": False, "error": "no current semester set"}
    section = await _find_prof_section(db, professor_id, sem.id, course_code)
    if not section:
        return {"scheduled": False,
                "error": await _why_not_teaching(db, professor_id, course_code, sem.name)}

    try:
        ed = date.fromisoformat(str(exam_date).strip())
    except ValueError:
        return {"scheduled": False, "error": f"Invalid date {exam_date!r}; use YYYY-MM-DD."}
    try:
        st = time_cls.fromisoformat(str(start_time).strip())
        en = time_cls.fromisoformat(str(end_time).strip())
    except ValueError:
        return {"scheduled": False, "error": "Invalid time; use 24-hour HH:MM."}
    if en <= st:
        return {"scheduled": False, "error": "End time must be after start time."}

    # Same one-Partial / one-Final-per-section guard the form route enforces.
    from app.core.exceptions import BadRequestError
    from app.services.professor_service import _assert_no_duplicate_gradable_exam
    try:
        await _assert_no_duplicate_gradable_exam(db, section.id, et)
    except BadRequestError as exc:
        return {"scheduled": False, "error": exc.detail}

    exam = Exam(section_id=section.id, exam_type=et, exam_date=ed,
                start_time=st, end_time=en, location=(location or None))
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    return {
        "scheduled": True,
        "exam_id": exam.id,
        "course_code": section.course.code,
        "exam_type": et,
        "exam_date": str(ed),
        "start_time": str(st),
        "end_time": str(en),
        "location": location or None,
    }


async def _tool_list_my_courses(db, professor_id, **_) -> dict:
    sem = await _current_semester(db)
    if not sem:
        return {"semester": None, "courses": []}
    rows = (await db.execute(
        select(Course.code, Course.name, Course.credits, CourseSection.id, CourseSection.section_code)
        .join(CourseSection, CourseSection.course_id == Course.id)
        .where(CourseSection.semester_id == sem.id)
        .where(or_(
            CourseSection.instructor_id == professor_id,
            Course.instructor_id == professor_id,
        ))
    )).all()
    courses = []
    for code, name, credits, section_id, section_code in rows:
        cnt = (await db.execute(
            select(func.count(StudentEnrollment.id))
            .where(StudentEnrollment.section_id == section_id)
            .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
        )).scalar() or 0
        courses.append({
            "code": code, "name": name, "credits": credits,
            "section": section_code, "enrolled": cnt,
        })
    return {"semester": sem.name, "count": len(courses), "courses": courses}


async def _tool_get_course_roster(db, professor_id, course_code=None, **_) -> dict:
    if not course_code:
        return {"error": "course_code is required"}
    sem = await _current_semester(db)
    if not sem:
        return {"error": "no current semester set"}
    section = await _find_prof_section(db, professor_id, sem.id, course_code)
    if not section:
        return {"found": False, "course_code": course_code,
                "note": "You don't teach a course with that code this semester."}

    enrollments = (await db.execute(
        select(StudentEnrollment)
        .options(selectinload(StudentEnrollment.student))
        .where(StudentEnrollment.section_id == section.id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()

    students = []
    for e in enrollments:
        students.append({
            "name": f"{e.student.first_name} {e.student.last_name}",
            "student_number": e.student.student_number,
            "attendance_pct": await _attendance_pct(db, e.id),
            "current_grade": float(e.total_grade) if e.total_grade is not None else None,
            "status": e.status,
        })
    return {
        "found": True,
        "course_code": section.course.code,
        "course_name": section.course.name,
        "section": section.section_code,
        "count": len(students),
        "students": students,
    }


async def _tool_get_student_grades(
    db, professor_id, course_code=None, student=None, **_
) -> dict:
    if not course_code or not student:
        return {"error": "course_code and student are required."}
    sem = await _current_semester(db)
    if not sem:
        return {"error": "no current semester set"}
    section = await _find_prof_section(db, professor_id, sem.id, course_code)
    if not section:
        return {
            "found": False, "course_code": course_code,
            "note": await _why_not_teaching(db, professor_id, course_code, sem.name),
        }

    enrollments = (await db.execute(
        select(StudentEnrollment)
        .options(selectinload(StudentEnrollment.student))
        .where(StudentEnrollment.section_id == section.id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()

    needle = student.strip().lower()
    matches = []
    for e in enrollments:
        s = e.student
        full = f"{s.first_name} {s.last_name}".lower()
        sn = (s.student_number or "").lower()
        if (
            sn == needle
            or needle in full
            or needle in s.first_name.lower()
            or needle in s.last_name.lower()
        ):
            matches.append(e)

    if not matches:
        return {
            "found": False, "course_code": section.course.code, "student_query": student,
            "note": f"No student matching '{student}' is enrolled in "
                    f"{section.course.code} this semester.",
        }

    if len(matches) > 1:
        return {
            "found": True, "ambiguous": True, "course_code": section.course.code,
            "matches": [
                {"name": f"{e.student.first_name} {e.student.last_name}",
                 "student_number": e.student.student_number}
                for e in matches
            ],
            "note": "Multiple students matched. Ask which one (student number disambiguates).",
        }

    e = matches[0]
    s = e.student
    return {
        "found": True,
        "course_code": section.course.code,
        "course_name": section.course.name,
        "student_name": f"{s.first_name} {s.last_name}",
        "student_number": s.student_number,
        "partial_grade": float(e.partial_grade) if e.partial_grade is not None else None,
        "attendance_grade": float(e.attendance_grade) if e.attendance_grade is not None else None,
        "final_grade": float(e.final_grade) if e.final_grade is not None else None,
        "total_grade": float(e.total_grade) if e.total_grade is not None else None,
        "letter_grade": e.grade,
        "status": e.status,
        "scale": {"partial_max": 30, "attendance_max": 10, "final_max": 60, "total_max": 100},
    }


async def _tool_get_at_risk_students(db, professor_id, **_) -> dict:
    from app.services.professor_service import get_professor_dashboard
    dash = await get_professor_dashboard(db, professor_id)
    return {
        "semester": dash["current_semester"],
        "count": len(dash["at_risk"]),
        "at_risk": dash["at_risk"],
    }


async def _tool_get_course_summary(db, professor_id, course_code=None, **_) -> dict:
    if not course_code:
        return {"error": "course_code is required"}
    sem = await _current_semester(db)
    if not sem:
        return {"error": "no current semester set"}
    section = await _find_prof_section(db, professor_id, sem.id, course_code)
    if not section:
        return {"found": False, "course_code": course_code}

    enrollments = (await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.section_id == section.id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()

    grades = [float(e.total_grade) for e in enrollments if e.total_grade is not None]
    att_pcts = []
    for e in enrollments:
        p = await _attendance_pct(db, e.id)
        if p is not None:
            att_pcts.append(p)

    # Grade distribution by letter band
    dist = defaultdict(int)
    for g in grades:
        if g >= 90: dist["A"] += 1
        elif g >= 80: dist["B"] += 1
        elif g >= 70: dist["C"] += 1
        elif g >= 60: dist["D"] += 1
        else: dist["F"] += 1

    return {
        "found": True,
        "course_code": section.course.code,
        "course_name": section.course.name,
        "enrolled": len(enrollments),
        "average_grade": round(sum(grades) / len(grades), 1) if grades else None,
        "average_attendance_pct": round(sum(att_pcts) / len(att_pcts), 1) if att_pcts else None,
        "grade_distribution": dict(dist),
    }


TOOL_DISPATCH = {
    "send_course_announcement": _tool_send_course_announcement,
    "schedule_exam": _tool_schedule_exam,
    "list_my_courses": _tool_list_my_courses,
    "get_course_roster": _tool_get_course_roster,
    "get_student_grades": _tool_get_student_grades,
    "get_at_risk_students": _tool_get_at_risk_students,
    "get_course_summary": _tool_get_course_summary,
    "search_university_docs": _tool_search_university_docs,   # ← add
}



# ─── Agent loop (same shape as the admin agent) ─────────────────────────────


async def _execute_tool(db, professor_id, name, args) -> str:
    fn = TOOL_DISPATCH.get(name)
    if fn is None:
        return json.dumps({"error": f"unknown tool {name}"})
    try:
        result = await fn(db, professor_id, **args)
        return json.dumps(result, default=str)
    except Exception as e:
        logger.exception("professor tool %s failed", name)
        return json.dumps({"error": str(e)})


async def _request(messages: list[dict]):
    for attempt in range(settings.AGENT_MAX_RETRIES + 1):
        try:
            return await client.chat.completions.create(
                model=settings.AGENT_MODEL, messages=messages,
                tools=PROFESSOR_TOOLS, tool_choice="auto",
                temperature=settings.AGENT_TEMPERATURE,
                max_tokens=settings.AGENT_MAX_TOKENS,
            )
        except RateLimitError:
            if attempt < settings.AGENT_MAX_RETRIES:
                await asyncio.sleep(2 ** (attempt + 1))
            else:
                raise
        except APIError:
            raise


async def process_professor_message(
    db: AsyncSession, professor_id: int, message: str, history: list[dict]
) -> dict:
    start = time.time()
    today = date.today()
    system = SYSTEM_PROMPT.format(
        university=settings.UNIVERSITY_NAME,
        date=f"{today.isoformat()} ({today.strftime('%A')})",
    )

    messages = [{"role": "system", "content": system}]
    for m in history[-12:]:
        messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": message})

    fn_count = 0
    response = await _request(messages)

    depth = 0
    while (response.choices[0].message.tool_calls
           and depth < settings.AGENT_MAX_FUNCTION_DEPTH):
        tool_calls = response.choices[0].message.tool_calls
        messages.append({
            "role": "assistant",
            "content": response.choices[0].message.content,
            "tool_calls": [{
                "id": tc.id, "type": "function",
                "function": {"name": tc.function.name,
                             "arguments": tc.function.arguments},
            } for tc in tool_calls],
        })
        for tc in tool_calls:
            try:
                args = json.loads(tc.function.arguments)
            except json.JSONDecodeError:
                args = {}
            result = await _execute_tool(db, professor_id, tc.function.name, args)
            fn_count += 1
            messages.append({
                "role": "tool", "tool_call_id": tc.id,
                "name": tc.function.name, "content": result,
            })
        response = await _request(messages)
        depth += 1

    elapsed_ms = round((time.time() - start) * 1000, 1)
    return {
        "response": response.choices[0].message.content or "",
        "tools_called": fn_count,
        "processing_time_ms": elapsed_ms,
    }
