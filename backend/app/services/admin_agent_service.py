import asyncio
import json
import logging
import time
from datetime import date

from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.config import settings
from app.models.announcement import Announcement
from app.models.course import Course
from app.models.dean import Dean
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.faculty import Faculty
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.models.user import User
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.services import rag_service, university_service




logger = logging.getLogger(__name__)
client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
SYSTEM_PROMPT = """You are an AI assistant for the {university} administrator portal.

The current date is {date}.You help the admin answer questions about students, professors, deans,
department heads, courses, departments, degree plans, and university policies
and procedures (handbooks, financial aid, registration, graduation, etc.).
Use search_knowledge_base for policy/procedure questions where the answer
lives in uploaded documents rather than the database. You have READ-ONLY tools — you
cannot create, update, or delete anything. If the admin asks you to perform an action that
requires writing data, politely tell them they should use the relevant admin page.
IMPORTANT: Dates in documents use DD/MM/YYYY format (European/Lebanese standard).
For example, "13/06/2026" means June 13, 2026 — NOT June 6. Always interpret dates
as day/month/year unless explicitly stated otherwise.


CRITICAL: Only answer questions using data returned by your tools. If a question cannot be
answered with the tools available (e.g. policies, procedures, requirements not stored in the
database), say "I don't have that information in the system" — never guess, never fall back
on generic knowledge about universities. If a tool returns nothing, say so plainly.

Be concise. Use tables/bullets for lists. If a query would return too many rows, summarize
and offer to filter."""


ADMIN_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_admin_stats",
            "description": "Get high-level counts: students, professors, deans, departments, faculties, courses, announcements.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_professors",
            "description": "List professors, optionally filtered by department code (e.g. 'CCE') or name search.",
            "parameters": {
                "type": "object",
                "properties": {
                    "department_code": {"type": "string", "description": "Filter by department code"},
                    "name_search": {"type": "string", "description": "Match against first/last name"},
                    "limit": {"type": "integer", "default": 20, "maximum": 50},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_deans",
            "description": "List all deans with their faculty and term info.",
            "parameters": {"type": "object", "properties": {
                "active_only": {"type": "boolean", "default": False,
                                "description": "Only deans with no term_end set"},
            }},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_department_heads",
            "description": "List department heads with their department.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
        {
        "type": "function",
        "function": {
            "name": "get_degree_plan",
            "description": (
                "Get graduation/degree requirements for a department: total credits required, "
                "total semesters, and the full list of required and elective courses. "
                "Use this when asked about graduation requirements, degree plans, required "
                "courses, or how many credits a program needs."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "department_code": {
                        "type": "string",
                        "description": "Department code, e.g. 'CCE' or 'IS'",
                    },
                },
                "required": ["department_code"],
            },
        },
    },

    {
        "type": "function",
        "function": {
            "name": "list_students",
            "description": "List students, optionally filtered by department, academic status, or name.",
            "parameters": {
                "type": "object",
                "properties": {
                    "department_code": {"type": "string"},
                    "academic_status": {"type": "string",
                                        "enum": ["active", "on_leave", "suspended", "graduated", "withdrawn"]},
                    "name_search": {"type": "string"},
                    "limit": {"type": "integer", "default": 20, "maximum": 50},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_departments",
            "description": "List all departments with their faculty and head.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "find_user_by_email",
            "description": "Look up a single user by email address. Returns roles and profile summary.",
            "parameters": {
                "type": "object",
                "properties": {"email": {"type": "string"}},
                "required": ["email"],
            },
        },
    },
        {
        "type": "function",
        "function": {
            "name": "search_knowledge_base",
            "description": (
                "Search the university's uploaded documents (handbooks, policies, "
                "course catalogs, graduation requirements PDFs, financial aid info, "
                "registration guides, etc.) for relevant passages. Use this for "
                "policy, procedure, and narrative questions — anything not in the "
                "structured database. Returns the top matching text chunks with "
                "their source filenames."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The search query — phrase it like the user's question.",
                    },
                    "top_k": {
                        "type": "integer",
                        "description": "How many chunks to retrieve (1-10).",
                        "default": 5,
                    },
                },
                "required": ["query"],
            },
        },
    },

]

# ─── Tool implementations ──────────────────────────────────────────────────


async def _tool_get_admin_stats(db: AsyncSession, **_) -> dict:
    students = (await db.execute(select(func.count(Student.id)))).scalar() or 0
    professors = (await db.execute(select(func.count(Professor.id)))).scalar() or 0
    deans = (await db.execute(select(func.count(Dean.id)))).scalar() or 0
    dh = (await db.execute(select(func.count(DepartmentHead.id)))).scalar() or 0
    departments = (await db.execute(select(func.count(Department.id)))).scalar() or 0
    faculties = (await db.execute(select(func.count(Faculty.id)))).scalar() or 0
    courses = (await db.execute(select(func.count(Course.id)))).scalar() or 0
    announcements = (await db.execute(
        select(func.count(Announcement.id)).where(Announcement.is_active == True)
    )).scalar() or 0
    return {
        "students": students, "professors": professors, "deans": deans,
        "department_heads": dh, "departments": departments,
        "faculties": faculties, "courses": courses,
        "active_announcements": announcements,
    }


async def _tool_list_professors(db: AsyncSession, department_code=None,
                                 name_search=None, limit=20, **_) -> dict:
    limit = min(limit or 20, 50)
    q = (select(Professor)
         .options(selectinload(Professor.faculty_member),
                  selectinload(Professor.department)))
    if department_code:
        q = q.join(Department).where(Department.code.ilike(department_code))
    if name_search:
        q = q.join(FacultyMember).where(or_(
            FacultyMember.first_name.ilike(f"%{name_search}%"),
            FacultyMember.last_name.ilike(f"%{name_search}%"),
        ))
    q = q.limit(limit)
    rows = (await db.execute(q)).unique().scalars().all()
    return {"count": len(rows), "professors": [{
        "employee_id": p.employee_id,
        "name": f"{p.first_name} {p.last_name}",
        "title": str(p.title.value if hasattr(p.title, "value") else p.title),
        "department": p.department.name if p.department else None,
        "specialization": p.specialization,
    } for p in rows]}


async def _tool_list_deans(db: AsyncSession, active_only=False, **_) -> dict:
    q = select(Dean).options(
        selectinload(Dean.faculty),
        selectinload(Dean.faculty_member),
    )
    if active_only:
        q = q.where(Dean.term_end.is_(None))
    rows = (await db.execute(q)).unique().scalars().all()
    return {"count": len(rows), "deans": [{
        "employee_id": d.employee_id,
        "name": f"{d.first_name} {d.last_name}",
        "title": d.title,
        "faculty": d.faculty.name if d.faculty else None,
        "term_start": str(d.term_start),
        "term_end": str(d.term_end) if d.term_end else None,
    } for d in rows]}


async def _tool_list_department_heads(db: AsyncSession, **_) -> dict:
    q = select(DepartmentHead).options(
        selectinload(DepartmentHead.department),
        selectinload(DepartmentHead.faculty_member),
    )
    rows = (await db.execute(q)).unique().scalars().all()
    return {"count": len(rows), "department_heads": [{
        "employee_id": h.employee_id,
        "name": f"{h.first_name} {h.last_name}",
        "title": h.title,
        "department": h.department.name if h.department else None,
        "term_start": str(h.term_start),
        "term_end": str(h.term_end) if h.term_end else None,
    } for h in rows]}


async def _tool_list_students(db: AsyncSession, department_code=None,
                               academic_status=None, name_search=None,
                               limit=20, **_) -> dict:
    limit = min(limit or 20, 50)
    q = select(Student).options(selectinload(Student.department))
    if department_code:
        q = q.join(Department).where(Department.code.ilike(department_code))
    if academic_status:
        q = q.where(Student.academic_status == academic_status)
    if name_search:
        q = q.where(or_(
            Student.first_name.ilike(f"%{name_search}%"),
            Student.last_name.ilike(f"%{name_search}%"),
        ))
    q = q.limit(limit)
    rows = (await db.execute(q)).unique().scalars().all()
    return {"count": len(rows), "students": [{
        "student_number": s.student_number,
        "name": f"{s.first_name} {s.last_name}",
        "department": s.department.name if s.department else None,
        "enrollment_year": s.enrollment_year,
        "status": s.academic_status,
    } for s in rows]}


async def _tool_list_departments(db: AsyncSession, **_) -> dict:
    q = select(Department).options(
        selectinload(Department.faculty),
        selectinload(Department.head).selectinload(DepartmentHead.faculty_member),
    )
    rows = (await db.execute(q)).unique().scalars().all()
    return {"count": len(rows), "departments": [{
        "code": d.code,
        "name": d.name,
        "faculty": d.faculty.name if d.faculty else None,
        "head": (f"{d.head.first_name} {d.head.last_name}" if d.head else None),
    } for d in rows]}

async def _tool_get_degree_plan(db: AsyncSession, department_code=None, **_) -> dict:
    if not department_code:
        return {"error": "department_code is required"}
    q = (select(DegreePlan)
         .join(Department)
         .where(Department.code.ilike(department_code))
         .options(
             selectinload(DegreePlan.department),
             selectinload(DegreePlan.courses).selectinload(DegreePlanCourse.course),
         ))
    plans = (await db.execute(q)).unique().scalars().all()
    if not plans:
        return {"found": False, "department_code": department_code}
    return {
        "found": True,
        "department_code": department_code,
        "plans": [{
            "name": p.name,
            "department": p.department.name if p.department else None,
            "total_credits_required": p.total_credits_required,
            "total_semesters": p.total_semesters,
            "course_count": len(p.courses),
            "required_courses": [{
                "code": c.course.code,
                "name": c.course.name,
                "credits": c.course.credits,
                "semester": c.semester_number,
            } for c in p.courses if not c.is_elective],
            "elective_courses": [{
                "code": c.course.code,
                "name": c.course.name,
                "credits": c.course.credits,
                "semester": c.semester_number,
            } for c in p.courses if c.is_elective],
        } for p in plans],
    }
async def _tool_search_knowledge_base(db: AsyncSession, query=None, top_k=5, **_) -> dict:
    if not query:
        return {"error": "query is required"}
    top_k = max(1, min(top_k or 5, 10))
    # Admin chat: pass an admin scope so the visibility filter is bypassed
    # and the agent can see every RAG chunk regardless of targeting.
    admin_scope = university_service.AnnouncementScope(role="admin", user_id=0)
    results = await rag_service.similarity_search(db, query, admin_scope, top_k)
    results = [r for r in results if r["score"] > settings.RAG_MIN_SCORE]
    if not results:
        return {"found": False, "query": query, "results": []}
    return {
        "found": True,
        "query": query,
        "results": [{
            "source": r["source"],
            "score": round(r["score"], 3),
            "content": r["content"],
        } for r in results],
    }


async def _tool_find_user_by_email(db: AsyncSession, email=None, **_) -> dict:
    if not email:
        return {"error": "email is required"}
    q = (select(User)
         .options(
             selectinload(User.student_profile),
             selectinload(User.faculty_member).selectinload(FacultyMember.professor_profile),
             selectinload(User.faculty_member).selectinload(FacultyMember.dean_profile),
             selectinload(User.faculty_member).selectinload(FacultyMember.department_head_profile),
         )
         .where(User.email.ilike(email.strip())))
    user = (await db.execute(q)).unique().scalar_one_or_none()
    if not user:
        return {"found": False}
    return {
        "found": True, "id": user.id, "email": user.email,
        "is_active": user.is_active, "is_admin": user.is_admin,
        "roles": user.get_roles(),
    }


TOOL_DISPATCH = {
    "get_admin_stats": _tool_get_admin_stats,
    "list_professors": _tool_list_professors,
    "list_deans": _tool_list_deans,
    "list_department_heads": _tool_list_department_heads,
    "list_students": _tool_list_students,
    "list_departments": _tool_list_departments,
     "get_degree_plan": _tool_get_degree_plan,
    "find_user_by_email": _tool_find_user_by_email,
    "search_knowledge_base": _tool_search_knowledge_base,
}

# ─── Agent loop ────────────────────────────────────────────────────────────


async def _execute_tool(db: AsyncSession, name: str, args: dict) -> str:
    fn = TOOL_DISPATCH.get(name)
    if fn is None:
        return json.dumps({"error": f"unknown tool {name}"})
    try:
        result = await fn(db, **args)
        return json.dumps(result, default=str)
    except Exception as e:  # surface to model so it can adapt
        logger.exception("admin tool %s failed", name)
        return json.dumps({"error": str(e)})


async def _request(messages: list[dict]):
    for attempt in range(settings.AGENT_MAX_RETRIES + 1):
        try:
            return await client.chat.completions.create(
                model=settings.OPENAI_CHAT_MODEL, messages=messages,
                tools=ADMIN_TOOLS, tool_choice="auto",
                parallel_tool_calls=True,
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


async def process_admin_message(
    db: AsyncSession, message: str, history: list[dict]
) -> dict:
    start = time.time()
    today = date.today()
    system = SYSTEM_PROMPT.format(
        university=settings.UNIVERSITY_NAME,
        date=f"{today.isoformat()} ({today.strftime('%A')})",
    )

    messages = [{"role": "system", "content": system}]
    for m in history[-12:]:  # cap context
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
            result = await _execute_tool(db, tc.function.name, args)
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


async def process_admin_message_stream(
    db: AsyncSession, message: str, history: list[dict]
):
    """Streaming variant of process_admin_message.

    Yields {"type": "token", "data": str} for incremental answer text and a
    final {"type": "done", "data": {tools_called, processing_time_ms}}.
    """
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
    depth = 0

    while True:
        stream = await client.chat.completions.create(
            model=settings.OPENAI_CHAT_MODEL,
            messages=messages,
            tools=ADMIN_TOOLS,
            tool_choice="auto",
            parallel_tool_calls=True,
            temperature=settings.AGENT_TEMPERATURE,
            max_tokens=settings.AGENT_MAX_TOKENS,
            stream=True,
        )

        content_piece = ""
        tool_acc: dict[int, dict] = {}

        async for chunk in stream:
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta
            if delta.content:
                content_piece += delta.content
                yield {"type": "token", "data": delta.content}
            if delta.tool_calls:
                for tcd in delta.tool_calls:
                    slot = tool_acc.setdefault(tcd.index, {"id": "", "name": "", "arguments": ""})
                    if tcd.id:
                        slot["id"] = tcd.id
                    if tcd.function and tcd.function.name:
                        slot["name"] += tcd.function.name
                    if tcd.function and tcd.function.arguments:
                        slot["arguments"] += tcd.function.arguments

        if not tool_acc or depth >= settings.AGENT_MAX_FUNCTION_DEPTH:
            break

        ordered = [tool_acc[i] for i in sorted(tool_acc)]
        messages.append({
            "role": "assistant",
            "content": content_piece or None,
            "tool_calls": [
                {
                    "id": t["id"],
                    "type": "function",
                    "function": {"name": t["name"], "arguments": t["arguments"]},
                }
                for t in ordered
            ],
        })
        for t in ordered:
            try:
                args = json.loads(t["arguments"]) if t["arguments"] else {}
            except json.JSONDecodeError:
                args = {}
            result = await _execute_tool(db, t["name"], args)
            fn_count += 1
            messages.append({
                "role": "tool", "tool_call_id": t["id"],
                "name": t["name"], "content": result,
            })
        depth += 1

    elapsed_ms = round((time.time() - start) * 1000, 1)
    yield {
        "type": "done",
        "data": {"tools_called": fn_count, "processing_time_ms": elapsed_ms},
    }