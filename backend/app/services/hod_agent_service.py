"""HoD AI chat agent — department-wide oversight + one confirm-then-send write tool."""

import asyncio
import json
import logging
import re
import time
from datetime import date

from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.models.announcement import Announcement
from app.models.attendance import Attendance
from app.models.course import Course
from app.models.course_section import CourseSection
from app.models.department_head import DepartmentHead
from app.models.enrollment import StudentEnrollment
from app.models.professor import Professor

logger = logging.getLogger(__name__)
client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

# Detects positive past-tense save/send language. Used to catch the
# model hallucinating a successful save when it never invoked the tool.
_SAVED_RE = re.compile(
    r"\b(has been|have been|been|was|is)\s+(saved|sent|posted|published)\b"
    r"|\b(saved|sent|posted|published)\s+(the\s+|your\s+)?announcement\b"
    r"|\b(announcement|message)\s+(was|has been|is|have been)\s+(saved|sent|posted|published)\b"
    r"|\bsuccessfully\s+(saved|sent|posted|published)\b",
    re.IGNORECASE,
)

SYSTEM_PROMPT = """You are an AI assistant for Dr. {hod_name}, head of the {department_name} ({department_code}) department at {university}.
Today is {date}.

You help with department-wide oversight: faculty list, course catalog, enrollment
numbers, average GPA, and sending announcements. Everything you do is scoped to
this department only — you cannot see other departments.

What you CAN do:
- Read: department stats, list professors, list courses, course summaries,
  list at-risk students in a course (by name + reason).
- **Knowledge base**: search uploaded university documents (memos,
  announcements, holiday notices, policies, FAQs) via search_university_docs.
  Always cite the source filename when you answer from a document.
- Write (with confirmation only): post an announcement to the entire department.
- Read upcoming exam schedule for any course (midterms, finals, quizzes) via list_department_exams.
- Delete a previously-saved department announcement (e.g. when correcting a
  mistake) via delete_announcement. No confirmation needed — only deletes
  announcements scoped to your department.


What you CANNOT do — refuse politely and point elsewhere:
- Change grades / mark attendance / schedule exams → "Those belong to the
  individual professor's portal."
- Manage enrollments → "Registration is handled by the student or the registrar."
- Edit course details → "Course management is handled by the admin."
- See or affect other departments → "I'm scoped to your department only."

Rules:
- Only answer using data your tools return. If a tool returns nothing, say so plainly.
- Never invent names, numbers, or grades.
- Be concise. Use bullet points or small tables for lists.

The announcement tool requires explicit confirmation in a SEPARATE turn:
1. When the head asks to post an announcement, FIRST reply with a preview:
   title, message, priority, AND audience (students / professors / everyone in
   the department). If the request makes the audience obvious, use that — e.g.
   "tell my professors..." → professors; "announce to students..." → students;
   topics like holidays, midterm week, building closures → everyone. If unclear,
   ask before showing the preview.
   Then ask "Save this announcement for the {department_code} department?
   Reply 'confirm' to proceed."
2. Do NOT call send_department_announcement until they confirm in their NEXT message.
3. CRITICAL: When the head confirms, you MUST emit a tool call to
   send_department_announcement on that same turn. NEVER claim an announcement
   is "saved", "sent", "posted", or "published" unless you actually invoked
   the tool and received `sent: true` back. If you only describe a save without
   a tool call, the announcement does NOT exist — the system will detect this
   and block your reply.
4. After saving (i.e., the tool returned `sent: true`), confirm in one short
   sentence naming the department AND the audience.
5. If they change details or decline, update the preview and ask again —
   never save unconfirmed. After a revision, when they confirm, return to
   step 3 — emit the tool call.
6.If the head is correcting an already-saved announcement, FIRST call
delete_announcement on the original (pass announcement_id from the previous
send result, or the title), THEN send the corrected version.

"""

HOD_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_department_overview",
            "description": "Get headline numbers for the department: professor count, student count, course count, average GPA, current enrollment count. Use for 'how big is my department', 'overall stats', 'what's the average GPA'.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_professors",
            "description": "List all professors in the department with their title, specialization, and email. Use for 'who teaches in my department', 'list my faculty'.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_courses",
            "description": "List all courses offered by the department with credit count and current enrollment. Use for 'what courses do we offer', 'show me the catalog'.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_course_summary",
            "description": "Get a quick summary for one course in this department: enrolled count, average grade, instructor, at-risk count. Use for 'how is CCE410 doing', 'what's the average in CCE200', 'tell me about CCE300'.",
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
            "name": "list_at_risk_in_course",
            "description": "List the actual at-risk students in a specific course (by name + student number), with the reason for each — low attendance (<75%) or low total grade (<60/100). Use for 'who is failing CCE410', 'show me struggling students in CCE200', 'who needs help in X'. Returns names so the HoD can intervene.",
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
            "name": "send_department_announcement",
            "description": "Post an announcement to the department. The `audience` field controls who sees it: 'students' (students only), 'professors' (professors only), or 'all' (everyone in the department — default; use for messages relevant to both, e.g. midterm week, holidays, building closures). If the HoD's request makes the audience obvious (e.g. 'tell my professors X' → professors; 'announce to students X' → students), infer it. Otherwise ask. CRITICAL: do NOT call this until the head confirms in a SEPARATE turn. First show a preview (title, message, priority, audience) and ask them to confirm.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "content": {"type": "string"},
                    "priority": {"type": "string", "enum": ["low", "normal", "high"]},
                    "audience": {"type": "string", "enum": ["all", "students", "professors"]},
                },
                "required": ["title", "content"],
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "search_university_docs",
            "description": "Search the university's document library — announcements, administrative memos, holiday schedules, policies, FAQs, anything an admin has uploaded. Use this for ANY factual question whose answer isn't in your other tools (e.g. 'when is the holiday', 'what does memo 15 say', 'are classes suspended', 'what is the leave policy'). Returns the most relevant chunks with their source filename. Cite the source in your reply.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Natural-language question or keywords."}
                },
                "required": ["query"],
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "list_department_exams",
            "description": "List exams scheduled for courses in this department. Use for 'when is the CCE410 midterm', 'show upcoming finals', 'any quizzes next week'. Filters: when (upcoming/past/all, default upcoming), course_code (e.g. 'CCE410'), exam_type (midterm/final/quiz/practical). Returns date, time, location, course code, section.",
            "parameters": {
                "type": "object",
                "properties": {
                    "when":         {"type": "string", "enum": ["upcoming", "past", "all"]},
                    "course_code":  {"type": "string"},
                    "exam_type":    {"type": "string", "enum": ["midterm", "final", "quiz", "practical"]},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_announcement",
            "description": "Delete a previously-saved department announcement. Use when the user is undoing or correcting one they just sent. Identify it by announcement_id (best — comes back from send_department_announcement) OR by title (case-insensitive substring; picks most recent). Only deletes announcements scoped to this HoD's department.",
            "parameters": {
                "type": "object",
                "properties": {
                    "announcement_id": {"type": "integer"},
                    "title":           {"type": "string"},
                },
            },
        },
    },


]


# ─── Tool implementations ────────────────────────────────────────────────────
async def _tool_search_university_docs(db, dept_id, query=None, **_) -> dict:
    """RAG search over uploaded university documents (announcements, memos,
    policies, FAQs). Returns only chunks visible to this HoD's scope."""
    if not query or not query.strip():
        return {"error": "query is required"}

    from app.services.university_service import AnnouncementScope
    from app.services.rag_service import similarity_search
    from app.models.department import Department

    scope = AnnouncementScope(role="department_head", user_id=0)
    scope.department_ids = [dept_id]
    dept = await db.get(Department, dept_id)
    if dept and dept.faculty_id:
        scope.faculty_ids = [dept.faculty_id]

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

async def _tool_get_department_overview(db, dept_id, **_) -> dict:
    from app.services.department_head_service import get_department_statistics
    return await get_department_statistics(db, dept_id)


async def _tool_list_professors(db, dept_id, **_) -> dict:
    from app.services.department_head_service import get_department_professors
    profs = await get_department_professors(db, dept_id)
    return {"count": len(profs), "professors": profs}


async def _tool_list_courses(db, dept_id, **_) -> dict:
    """Returns courses + current enrolled count per course."""
    rows = (await db.execute(
        select(Course)
        .options(selectinload(Course.instructor))
        .where(Course.department_id == dept_id)
        .order_by(Course.code)
    )).unique().scalars().all()

    # Bulk fetch enrollments by course (via section)
    course_ids = [c.id for c in rows]
    enroll_counts: dict[int, int] = {}
    if course_ids:
        cnt_rows = (await db.execute(
            select(Course.id, func.count(StudentEnrollment.id))
            .join(CourseSection, CourseSection.course_id == Course.id)
            .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
            .where(Course.id.in_(course_ids))
            .where(StudentEnrollment.status == "enrolled")
            .group_by(Course.id)
        )).all()
        enroll_counts = {r[0]: r[1] for r in cnt_rows}

    courses = []
    for c in rows:
        instr = None
        if c.instructor and c.instructor.faculty_member:
            fm = c.instructor.faculty_member
            instr = f"{fm.first_name} {fm.last_name}"
        courses.append({
            "code": c.code,
            "name": c.name,
            "credits": c.credits,
            "instructor": instr,
            "enrolled": enroll_counts.get(c.id, 0),
            "is_active": c.is_active,
        })
    return {"count": len(courses), "courses": courses}


async def _tool_get_course_summary(db, dept_id, course_code=None, **_) -> dict:
    if not course_code:
        return {"error": "course_code is required"}
    code = course_code.strip()

    course = (await db.execute(
        select(Course)
        .options(selectinload(Course.instructor))
        .where(Course.code.ilike(code))
        .where(Course.department_id == dept_id)
    )).unique().scalars().first()

    if not course:
        return {"found": False, "course_code": code,
                "note": f"No course with code {code} found in this department."}

    enrollments = (await db.execute(
        select(StudentEnrollment)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .where(CourseSection.course_id == course.id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()

    grades = [float(e.total_grade) for e in enrollments if e.total_grade is not None]
    avg = round(sum(grades) / len(grades), 1) if grades else None
    at_risk = sum(1 for e in enrollments if e.total_grade is not None and float(e.total_grade) < 60)

    instructor_name = None
    if course.instructor and course.instructor.faculty_member:
        fm = course.instructor.faculty_member
        instructor_name = f"{fm.first_name} {fm.last_name}"

    return {
        "found": True,
        "course_code": course.code,
        "course_name": course.name,
        "credits": course.credits,
        "instructor": instructor_name,
        "enrolled": len(enrollments),
        "average_grade": avg,
        "at_risk_count": at_risk,
    }


async def _tool_send_department_announcement(
    db, dept_id, title=None, content=None,
    priority="normal", audience="all", _user_id=None, **_,
) -> dict:
    if not title or not content:
        return {"sent": False, "error": "title and content are both required."}
    if priority not in ("low", "normal", "high"):
        priority = "normal"

    # audience → target_roles. Empty list = no role constraint
    # (everyone in the department sees it: students + professors + dean + HoD).
    target_roles_map = {
        "all": [],
        "students": ["student"],
        "professors": ["professor"],
    }
    if audience not in target_roles_map:
        audience = "all"
    target_roles = target_roles_map[audience]

    ann = Announcement(
        title=title.strip(),
        content=content.strip(),
        priority=priority,
        is_active=True,
        department_id=dept_id,
        target_roles=target_roles,
        # Stamp authorship so the HoD's own bell can filter their outbound mail.
        created_by_user_id=_user_id,
    )
    db.add(ann)
    await db.commit()
    await db.refresh(ann)
    return {
        "sent": True,
        "announcement_id": ann.id,
        "department_id": dept_id,
        "title": ann.title,
        "priority": ann.priority,
        "audience": audience,
    }

async def _tool_list_at_risk_in_course(db, dept_id, course_code=None, **_) -> dict:
    """Return at-risk students in one course of the HoD's department.
    A student is at-risk if attendance < 75% OR total grade < 60/100."""
    if not course_code:
        return {"error": "course_code is required"}
    code = course_code.strip()

    course = (await db.execute(
        select(Course)
        .where(Course.code.ilike(code))
        .where(Course.department_id == dept_id)
    )).unique().scalars().first()

    if not course:
        return {
            "found": False, "course_code": code,
            "note": f"No course with code {code} in this department.",
        }

    enrollments = (await db.execute(
        select(StudentEnrollment)
        .options(selectinload(StudentEnrollment.student))
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .where(CourseSection.course_id == course.id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()

    at_risk = []
    for e in enrollments:
        # Compute attendance percentage from this enrollment's records
        recs = (await db.execute(
            select(Attendance.status).where(Attendance.enrollment_id == e.id)
        )).all()
        att_pct = None
        if recs:
            attended = sum(1 for (s,) in recs if s in ("present", "late"))
            att_pct = round(attended / len(recs) * 100, 1)

        total = float(e.total_grade) if e.total_grade is not None else None

        reasons = []
        if att_pct is not None and att_pct < 75:
            reasons.append(f"attendance {att_pct:.0f}%")
        if total is not None and total < 60:
            reasons.append(f"grade {total:.0f}/100")

        if reasons:
            at_risk.append({
                "name": f"{e.student.first_name} {e.student.last_name}",
                "student_number": e.student.student_number,
                "attendance_pct": att_pct,
                "total_grade": total,
                "reason": ", ".join(reasons),
            })

    return {
        "found": True,
        "course_code": course.code,
        "course_name": course.name,
        "total_enrolled": len(enrollments),
        "at_risk_count": len(at_risk),
        "at_risk": at_risk,
    }
async def _tool_list_department_exams(
    db, dept_id, when="upcoming", course_code=None, exam_type=None, **_,
) -> dict:
    """List exams for the HoD's dept, filtered by when/course/type."""
    from app.services.department_head_service import get_department_exams
    exams = await get_department_exams(
        db, dept_id,
        when=when if when in ("upcoming", "past", "all") else "upcoming",
        course_code=course_code,
        exam_type=exam_type,
    )
    if not exams:
        return {"found": False, "count": 0,
                "note": "No exams match those filters."}
    return {
        "found": True,
        "count": len(exams),
        "exams": [
            {
                "course_code": e["course_code"],
                "course_name": e["course_name"],
                "section": e["section_code"],
                "type": e["exam_type"],
                "date": e["exam_date"],
                "time": f"{e['start_time'][:5]}–{e['end_time'][:5]}",
                "location": e["location"],
            }
            for e in exams[:50]
        ],
    }
async def _tool_delete_announcement(
    db, dept_id, announcement_id=None, title=None, **_,
) -> dict:
    if announcement_id is None and not (title or "").strip():
        return {"deleted": False, "error": "Provide either announcement_id or title."}

    q = select(Announcement).where(Announcement.department_id == dept_id)
    if announcement_id is not None:
        q = q.where(Announcement.id == int(announcement_id))
    else:
        q = q.where(Announcement.title.ilike(f"%{title.strip()}%")) \
             .order_by(Announcement.created_at.desc()).limit(1)

    ann = (await db.execute(q)).unique().scalars().first()
    if ann is None:
        return {"deleted": False,
                "error": "No matching announcement found in your department."}

    ann_id = ann.id
    ann_title = ann.title
    await db.delete(ann)
    await db.commit()
    return {"deleted": True, "id": ann_id, "title": ann_title}


TOOL_DISPATCH = {
    "get_department_overview": _tool_get_department_overview,
    "list_professors": _tool_list_professors,
    "list_courses": _tool_list_courses,
    "list_department_exams": _tool_list_department_exams,
    "get_course_summary": _tool_get_course_summary,
    "list_at_risk_in_course": _tool_list_at_risk_in_course,
    "search_university_docs": _tool_search_university_docs,
    "send_department_announcement": _tool_send_department_announcement,
    "delete_announcement": _tool_delete_announcement,
}


# ─── Agent loop ──────────────────────────────────────────────────────────────

async def _execute_tool(db, dept_id, user_id, name, args) -> str:
    fn = TOOL_DISPATCH.get(name)
    if fn is None:
        return json.dumps({"error": f"unknown tool {name}"})
    try:
        # _user_id is consumed only by send_department_announcement; other tools
        # absorb it through their **_ catch-all.
        result = await fn(db, dept_id, _user_id=user_id, **args)
        return json.dumps(result, default=str)
    except Exception as e:
        logger.exception("hod tool %s failed", name)
        return json.dumps({"error": str(e)})


async def _request(messages):
    for attempt in range(settings.AGENT_MAX_RETRIES + 1):
        try:
            return await client.chat.completions.create(
                model=settings.AGENT_MODEL, messages=messages,
                tools=HOD_TOOLS, tool_choice="auto",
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


async def process_hod_message(
    db: AsyncSession, dept_head_id: int, message: str, history: list[dict]
) -> dict:
    start = time.time()
    today = date.today()

    # Load HoD profile so the system prompt can address them by name + dept.
    dh = (await db.execute(
        select(DepartmentHead)
        .options(
            selectinload(DepartmentHead.department),
            selectinload(DepartmentHead.faculty_member),
        )
        .where(DepartmentHead.id == dept_head_id)
    )).unique().scalars().first()

    if not dh:
        return {"response": "Department head profile not found.",
                "tools_called": 0, "processing_time_ms": 0}

    hod_name = (f"{dh.faculty_member.first_name} {dh.faculty_member.last_name}"
                if dh.faculty_member else "Doctor")
    dept_name = dh.department.name if dh.department else "your department"
    dept_code = dh.department.code if dh.department else "—"
    dept_id = dh.department_id
    # Stamp authorship on outbound announcements so the HoD's own bell can hide them.
    hod_user_id = dh.faculty_member.user_id if dh.faculty_member else None

    system = SYSTEM_PROMPT.format(
        hod_name=hod_name,
        department_name=dept_name,
        department_code=dept_code,
        university=settings.UNIVERSITY_NAME,
        date=f"{today.isoformat()} ({today.strftime('%A')})",
    )

    messages = [{"role": "system", "content": system}]
    for m in history[-12:]:
        messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": message})

    fn_count = 0
    ann_sent = False  # True if send_department_announcement actually saved this turn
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
            result = await _execute_tool(db, dept_id, hod_user_id, tc.function.name, args)
            fn_count += 1
            if tc.function.name == "send_department_announcement":
                try:
                    parsed = json.loads(result)
                    if parsed.get("sent") is True:
                        ann_sent = True
                except (json.JSONDecodeError, AttributeError):
                    pass
            messages.append({
                "role": "tool", "tool_call_id": tc.id,
                "name": tc.function.name, "content": result,
            })
        response = await _request(messages)
        depth += 1

    final = response.choices[0].message.content or ""

    # Defensive guard: if the model claims an announcement was saved but never
    # actually invoked the send tool this turn, replace the reply so the head
    # isn't tricked into thinking the announcement exists.
    if not ann_sent and _SAVED_RE.search(final):
        logger.warning(
            "hod agent: blocked hallucinated save (dept_head_id=%s) — "
            "final reply claimed save but send_department_announcement was not called",
            dept_head_id,
        )
        final = (
            "I was about to save that, but I didn't actually invoke the save tool. "
            "Please reply 'confirm' once more and I'll save it for real."
        )

    elapsed_ms = round((time.time() - start) * 1000, 1)
    return {
        "response": final,
        "tools_called": fn_count,
        "processing_time_ms": elapsed_ms,
    }
