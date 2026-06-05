"""Dean AI agent — faculty-level oversight tools."""
import asyncio
import json
import logging
import re
import time
from datetime import date

from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.models.announcement import Announcement
from app.models.dean import Dean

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


SYSTEM_PROMPT = """You are an AI assistant for {dean_name}, Dean of {faculty_name} ({faculty_code}) at {university}.

Today is {date}.

What you CAN do:
- Read: faculty-wide stats and per-department comparison via get_faculty_overview
  and list_departments. Each department row includes its HoD's name, professor
  count, student count, courses count, average GPA, and at-risk count.
- Drill into the actual at-risk students (names + reasons) via
  list_at_risk_students — optionally filter to one department. Useful when
  asked "why are students at risk" or "who is struggling in X".
- Knowledge base: search uploaded university documents via search_university_docs.
- Write (with confirmation only): post a faculty-wide announcement with audience targeting.
- Delete a previously-saved faculty announcement (e.g. when correcting a
  mistake) via delete_announcement. No confirmation needed — only deletes
  announcements scoped to your faculty.
- Look up students faculty-wide via list_faculty_students. Filter by department,
  GPA range, name, or student number. Sortable by GPA or name. Use for honor
  roll queries (high GPA), probation reviews (low GPA), individual lookups
  ("what's Karim's GPA"), or audits of any cohort.
- Read the faculty's weekly schedule and exam calendar via list_faculty_schedule
  and list_faculty_exams. Useful for "what's happening Friday", "when is the
  next final exam", "is Dr. X's load balanced".


What you CANNOT do — refuse politely and point elsewhere:
-  change individual student grades / attendance / transcripts → "That's
  managed by the department head or individual professor."
- Per-course rosters or per-section schedules → "That belongs to the HoD or
  professor portal."
- Affect other faculties → "I'm scoped to {faculty_code} only."

Rules:
- Only answer using data your tools return. If a tool returns nothing, say so plainly.
- Never invent names, numbers, or grades.
- Be concise. Use bullet points or small tables for lists; cite sources for docs.

The announcement tool requires explicit confirmation in a SEPARATE turn:
1. When the dean asks to post an announcement, FIRST reply with a preview:
   title, message, priority, AND audience (students / professors / HoDs / all).
   If the request makes the audience obvious, use that — e.g.,
   "tell my HoDs..." → HoDs; "broadcast to all students" → students.
   Then ask "Save this announcement for the {faculty_code} faculty?
   Reply 'confirm' to proceed."
2. Do NOT call send_faculty_announcement until they confirm in their NEXT message.
3. After saving, confirm in one short sentence naming the faculty AND the audience.
4. If they change details or decline, update the preview and ask again — never save unconfirmed.
5.If the user is correcting an already-saved announcement, FIRST call
delete_announcement on the original (pass the announcement_id from the
previous send_faculty_announcement result, or the title), THEN send the
corrected version. Don't leave duplicates in the database.

CRITICAL: Confirming the preview means you MUST emit a tool call to
send_faculty_announcement on that turn. Never claim something is "saved"
or "sent" without actually invoking the tool.
"""


DEAN_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_faculty_overview",
            "description": "Faculty headline numbers: department count, professor count, student count, course count, average faculty GPA, total at-risk students. Use for 'how big is my faculty', 'overall stats', 'how many at-risk students do I have'.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_departments",
            "description": "Per-department summary in this faculty. Each row includes department code+name, HoD name, professor count, student count, course count, average GPA, and at-risk count. Use for 'compare departments', 'which dept has highest GPA', 'who heads ME', 'how is CCE doing'.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_university_docs",
            "description": "Search the university's document library — administrative memos, holiday notices, policies, FAQs. Use for ANY factual question whose answer isn't in your other tools (e.g. 'are classes suspended', 'what is the leave policy'). Returns the most relevant chunks with source filename — cite it in your reply.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Natural-language question or keywords."},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "send_faculty_announcement",
            "description": "Post a faculty-wide announcement. `audience` controls who sees it: 'students' (faculty students only), 'professors' (faculty professors only), 'department_heads' (HoDs only), or 'all' (everyone in the faculty). CRITICAL: do NOT call this until the dean confirms in a SEPARATE turn. First show a preview (title, message, priority, audience) and ask them to confirm.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title":    {"type": "string"},
                    "content":  {"type": "string"},
                    "priority": {"type": "string", "enum": ["low", "normal", "high"]},
                    "audience": {"type": "string", "enum": ["all", "students", "professors", "department_heads"]},
                },
                "required": ["title", "content"],
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "list_at_risk_students",
            "description": "List individual at-risk students in the faculty with their names, department, year level, and the specific reason for each (low grade < 60 OR low attendance < 75% in named courses). Use for 'who is at risk', 'why are students at risk in ME', 'show me struggling students'. Optionally filter to a single department by code.",
            "parameters": {
                "type": "object",
                "properties": {
                    "department_code": {"type": "string", "description": "Optional. e.g. 'CCE', 'EE', 'ME'."},
                },
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "delete_announcement",
            "description": "Delete a previously-saved faculty announcement. Use when the user is undoing or correcting a mistake (e.g. they just sent one and realised the audience was wrong). Identify it by announcement_id (best — comes back from send_faculty_announcement) OR by title (case-insensitive substring match; picks the most recent if multiple). Only deletes announcements scoped to this dean's faculty.",
            "parameters": {
                "type": "object",
                "properties": {
                    "announcement_id": {"type": "integer", "description": "The id returned by send_faculty_announcement."},
                    "title":           {"type": "string",  "description": "Fallback if id unknown. Case-insensitive substring."},
                },
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "list_faculty_students",
            "description": "Search/filter students across the faculty. Use for 'top GPA students in EE', 'students below 2.0', 'what's Karim's GPA', 'students on probation', honor roll queries, and individual lookups. All filters optional and combine with AND. Returns name + dept + year + GPA + credits.",
            "parameters": {
                "type": "object",
                "properties": {
                    "department_code": {"type": "string", "description": "e.g. 'CCE', 'EE', 'ME'."},
                    "min_gpa":         {"type": "number"},
                    "max_gpa":         {"type": "number"},
                    "student_number":  {"type": "string", "description": "Substring match on student number."},
                    "name":            {"type": "string", "description": "Substring match on first OR last name."},
                    "sort_by":         {"type": "string", "enum": ["gpa_desc", "gpa_asc", "name"]},
                    "limit":           {"type": "integer", "description": "Default 25, max 100."},
                },
            },
        },
    },

    {
        "type": "function",
        "function": {
            "name": "list_faculty_schedule",
            "description": "Weekly schedule across the faculty (current semester). Use for 'what's happening Friday', 'what does Dr. X teach', 'which classes use Hall B'. Returns day/time/course/section/department/instructor/room for each class.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_faculty_exams",
            "description": "Exams scheduled across the faculty. Filters: when (upcoming/past/all, default upcoming), course_code, department_code (e.g. 'CCE'), exam_type (midterm/final/quiz/practical). Use for 'when is the CCE410 midterm', 'any finals next week', 'when does ME do midterms'.",
            "parameters": {
                "type": "object",
                "properties": {
                    "when":            {"type": "string", "enum": ["upcoming", "past", "all"]},
                    "course_code":     {"type": "string"},
                    "department_code": {"type": "string"},
                    "exam_type":       {"type": "string", "enum": ["midterm", "final", "quiz", "practical"]},
                },
            },
        },
    },


]


# ─── Tool implementations ────────────────────────────────────────────────────

async def _tool_get_faculty_overview(db, faculty_id, **_) -> dict:
    from app.services.dean_service import get_faculty_statistics, get_faculty_departments
    stats = await get_faculty_statistics(db, faculty_id)
    depts = await get_faculty_departments(db, faculty_id)
    total_at_risk = sum(d.get("at_risk_count", 0) for d in depts)
    return {**stats, "total_at_risk": total_at_risk}


async def _tool_list_departments(db, faculty_id, **_) -> dict:
    from app.services.dean_service import get_faculty_departments
    depts = await get_faculty_departments(db, faculty_id)
    if not depts:
        return {"count": 0, "departments": [], "note": "No departments in your faculty yet."}
    return {
        "count": len(depts),
        "departments": [
            {
                "code": d["code"],
                "name": d["name"],
                "head": d["head"]["name"] if d.get("head") else None,
                "professors": d["professor_count"],
                "students": d["student_count"],
                "courses": d["course_count"],
                "avg_gpa": d["avg_gpa"],
                "at_risk": d["at_risk_count"],
            }
            for d in depts
        ],
    }


async def _tool_search_university_docs(db, faculty_id, query=None, **_) -> dict:
    if not query or not query.strip():
        return {"error": "query is required"}
    from app.services.university_service import AnnouncementScope
    from app.services.rag_service import similarity_search

    scope = AnnouncementScope(role="dean", user_id=0)
    scope.faculty_ids = [faculty_id]

    hits = await similarity_search(db, query.strip(), scope, top_k=5)
    if not hits:
        return {"found": False, "query": query,
                "note": "No matching documents found in your visible library."}
    return {
        "found": True,
        "query": query,
        "results": [
            {"source": h["source"], "score": round(h["score"], 3),
             "content": h["content"][:800]}
            for h in hits
        ],
    }


async def _tool_send_faculty_announcement(
    db, faculty_id, title=None, content=None,
    priority="normal", audience="all", _user_id=None, **_,
) -> dict:
    if not title or not content:
        return {"sent": False, "error": "title and content are both required."}
    if priority not in ("low", "normal", "high"):
        priority = "normal"

    target_roles_map = {
        "all": [],
        "students": ["student"],
        "professors": ["professor"],
        "department_heads": ["department_head"],
    }
    if audience not in target_roles_map:
        audience = "all"
    target_roles = target_roles_map[audience]

    ann = Announcement(
        title=title.strip(),
        content=content.strip(),
        priority=priority,
        is_active=True,
        faculty_id=faculty_id,
        target_roles=target_roles,
        created_by_user_id=_user_id,
    )
    db.add(ann)
    await db.commit()
    await db.refresh(ann)
    return {
        "sent": True,
        "announcement_id": ann.id,
        "faculty_id": faculty_id,
        "title": ann.title,
        "priority": ann.priority,
        "audience": audience,
    }
async def _tool_list_at_risk_students(db, faculty_id, department_code=None, **_) -> dict:
    from app.services.dean_service import get_faculty_at_risk_students
    students = await get_faculty_at_risk_students(
        db, faculty_id, department_code=department_code,
    )
    if not students:
        return {"count": 0, "students": [],
                "note": "No at-risk students match those filters."}
    return {"count": len(students), "students": students[:50]}

async def _tool_delete_announcement(
    db, faculty_id, announcement_id=None, title=None, **_,
) -> dict:
    if announcement_id is None and not (title or "").strip():
        return {"deleted": False, "error": "Provide either announcement_id or title."}

    q = select(Announcement).where(Announcement.faculty_id == faculty_id)
    if announcement_id is not None:
        q = q.where(Announcement.id == int(announcement_id))
    else:
        q = q.where(Announcement.title.ilike(f"%{title.strip()}%")) \
             .order_by(Announcement.created_at.desc()).limit(1)

    ann = (await db.execute(q)).unique().scalars().first()
    if ann is None:
        return {"deleted": False,
                "error": "No matching announcement found in your faculty."}

    ann_id = ann.id
    ann_title = ann.title
    await db.delete(ann)
    await db.commit()
    return {"deleted": True, "id": ann_id, "title": ann_title}
async def _tool_list_faculty_students(
    db, faculty_id,
    department_code=None, min_gpa=None, max_gpa=None,
    student_number=None, name=None, sort_by="gpa_desc", limit=25,
    **_,
) -> dict:
    from app.services.dean_service import get_faculty_students
    students = await get_faculty_students(
        db, faculty_id,
        department_code=department_code,
        min_gpa=min_gpa, max_gpa=max_gpa,
        student_number=student_number, name=name,
        sort_by=sort_by, limit=limit,
    )
    if not students:
        return {"count": 0, "students": [],
                "note": "No students match those filters."}
    return {"count": len(students), "students": students}
async def _tool_list_faculty_schedule(db, faculty_id, **_) -> dict:
    from app.services.dean_service import get_faculty_schedule
    return await get_faculty_schedule(db, faculty_id)


async def _tool_list_faculty_exams(
    db, faculty_id,
    when="upcoming", course_code=None, department_code=None, exam_type=None, **_,
) -> dict:
    from app.services.dean_service import get_faculty_exams
    exams = await get_faculty_exams(
        db, faculty_id,
        when=when if when in ("upcoming", "past", "all") else "upcoming",
        course_code=course_code, department_code=department_code, exam_type=exam_type,
    )
    if not exams:
        return {"found": False, "count": 0, "note": "No exams match those filters."}
    return {
        "found": True,
        "count": len(exams),
        "exams": [
            {
                "course": e["course_code"], "department": e["department_code"],
                "section": e["section_code"], "type": e["exam_type"],
                "date": e["exam_date"],
                "time": f"{e['start_time'][:5]}–{e['end_time'][:5]}",
                "location": e["location"],
            }
            for e in exams[:50]
        ],
    }

TOOL_DISPATCH = {
    "get_faculty_overview":       _tool_get_faculty_overview,
    "list_departments":           _tool_list_departments,
    "search_university_docs":     _tool_search_university_docs,
    "send_faculty_announcement":  _tool_send_faculty_announcement,
    "delete_announcement":        _tool_delete_announcement,
    "list_at_risk_students":      _tool_list_at_risk_students,
    "list_faculty_students":      _tool_list_faculty_students,
    "list_faculty_schedule":      _tool_list_faculty_schedule,
    "list_faculty_exams":         _tool_list_faculty_exams,
}


# ─── Agent loop ──────────────────────────────────────────────────────────────

async def _execute_tool(db, faculty_id, user_id, name, args) -> str:
    fn = TOOL_DISPATCH.get(name)
    if fn is None:
        return json.dumps({"error": f"unknown tool {name}"})
    try:
        result = await fn(db, faculty_id, _user_id=user_id, **args)
        return json.dumps(result, default=str)
    except Exception as e:
        logger.exception("dean tool %s failed", name)
        return json.dumps({"error": str(e)})


async def _request(messages):
    for attempt in range(settings.AGENT_MAX_RETRIES + 1):
        try:
            return await client.chat.completions.create(
                model=settings.AGENT_MODEL, messages=messages,
                tools=DEAN_TOOLS, tool_choice="auto",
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


async def process_dean_message(
    db: AsyncSession, dean_id: int, message: str, history: list[dict]
) -> dict:
    from app.models.faculty_member import FacultyMember
    start = time.time()
    today = date.today()

    dean = (await db.execute(
        select(Dean)
        .options(
            selectinload(Dean.faculty),
            selectinload(Dean.faculty_member).selectinload(FacultyMember.user),
        )
        .where(Dean.id == dean_id)
    )).unique().scalars().first()

    if not dean:
        return {"response": "Dean profile not found.",
                "tools_called": 0, "processing_time_ms": 0}

    fm = dean.faculty_member
    dean_name = f"{fm.first_name} {fm.last_name}" if fm else "Doctor"
    faculty_name = dean.faculty.name if dean.faculty else "your faculty"
    faculty_code = dean.faculty.code if dean.faculty else "—"
    faculty_id = dean.faculty_id
    dean_user_id = fm.user_id if fm else None

    system = SYSTEM_PROMPT.format(
        dean_name=dean_name,
        faculty_name=faculty_name,
        faculty_code=faculty_code,
        university=settings.UNIVERSITY_NAME,
        date=f"{today.isoformat()} ({today.strftime('%A')})",
    )

    messages = [{"role": "system", "content": system}]
    for m in history[-12:]:
        messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": message})

    fn_count = 0
    ann_sent = False  # True if send_faculty_announcement actually saved this turn
    response = await _request(messages)
    depth = 0
    while (response.choices[0].message.tool_calls
           and depth < settings.AGENT_MAX_FUNCTION_DEPTH):
        tool_calls = response.choices[0].message.tool_calls
        messages.append(response.choices[0].message.model_dump())
        for tc in tool_calls:
            try:
                args = json.loads(tc.function.arguments or "{}")
            except Exception:
                args = {}
            result = await _execute_tool(db, faculty_id, dean_user_id, tc.function.name, args)
            fn_count += 1
            if tc.function.name == "send_faculty_announcement":
                try:
                    parsed = json.loads(result)
                    if parsed.get("sent") is True:
                        ann_sent = True
                except (json.JSONDecodeError, AttributeError):
                    pass
            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "name": tc.function.name,
                "content": result,
            })
        response = await _request(messages)
        depth += 1

    final = response.choices[0].message.content or ""

    # Defensive guard: if the model claims an announcement was saved but never
    # actually invoked send_faculty_announcement this turn, replace the reply
    # so the dean isn't tricked into thinking the announcement exists.
    if not ann_sent and _SAVED_RE.search(final):
        logger.warning(
            "dean agent: blocked hallucinated save (dean_id=%s) — "
            "final reply claimed save but send_faculty_announcement was not called",
            dean_id,
        )
        final = (
            "I was about to save that, but I didn't actually invoke the save tool. "
            "Please reply 'confirm' once more and I'll save it for real."
        )

    return {
        "response": final,
        "tools_called": fn_count,
        "processing_time_ms": int((time.time() - start) * 1000),
    }
