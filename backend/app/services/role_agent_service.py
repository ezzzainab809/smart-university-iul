"""Role-scoped chat agents for professor / department head / dean portals.

One parameterized agent serves all three staff roles. Each role gets:

* ``search_knowledge_base`` — RAG over the document corpus, **scoped to the
  caller's role** (the permission firewall: a professor sees the professor
  handbook, a dean sees the dean handbook, neither sees the other's, and none
  see admin-only docs). Scope is enforced in SQL inside
  ``rag_service.similarity_search`` via the ``AnnouncementScope``.
* A small set of read-only database tools wrapping the existing role services.

The agent loop mirrors ``admin_agent_service`` and supports both a blocking
response (``process_role_message``) and an SSE token stream
(``process_role_message_stream``).
"""

import asyncio
import json
import logging
import time
from dataclasses import dataclass, field
from datetime import date

from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.enums import Grade, SemesterType
from app.models.user import User
from app.services import (
    content_guard,
    dean_service,
    department_head_service,
    permission_firewall,
    professor_service,
    rag_service,
)
from app.services.permission_firewall import FirewallDenied, PermissionContext
from app.services.university_service import AnnouncementScope

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

ROLES = ("professor", "department_head", "dean")


# ─── Agent context ───────────────────────────────────────────────────────────

@dataclass
class RoleContext:
    db: AsyncSession
    role: str
    scope: AnnouncementScope
    professor_id: int | None = None
    department_id: int | None = None
    faculty_id: int | None = None


async def _build_context(db: AsyncSession, role: str, user: User) -> RoleContext:
    """Resolve the caller's profile + a role-scoped RAG scope.

    The scope is built from the freshly-fetched profile (which eager-loads the
    department/faculty) rather than the request user, so we never trip an async
    lazy-load. The RAG firewall only needs role + faculty_ids + department_ids.
    """
    if role == "professor":
        prof = await professor_service.get_professor_by_user_id(db, user.id)
        faculty_ids = (
            [prof.department.faculty_id]
            if prof.department and prof.department.faculty_id
            else []
        )
        scope = AnnouncementScope(
            role="professor",
            user_id=user.id,
            department_ids=[prof.department_id] if prof.department_id else [],
            faculty_ids=faculty_ids,
        )
        return RoleContext(db, role, scope, professor_id=prof.id, department_id=prof.department_id)

    if role == "department_head":
        dh = await department_head_service.get_department_head_by_user_id(db, user.id)
        faculty_ids = (
            [dh.department.faculty_id]
            if dh.department and dh.department.faculty_id
            else []
        )
        scope = AnnouncementScope(
            role="department_head",
            user_id=user.id,
            department_ids=[dh.department_id] if dh.department_id else [],
            faculty_ids=faculty_ids,
        )
        return RoleContext(db, role, scope, department_id=dh.department_id)

    if role == "dean":
        dean = await dean_service.get_dean_by_user_id(db, user.id)
        scope = AnnouncementScope(
            role="dean",
            user_id=user.id,
            faculty_ids=[dean.faculty_id] if dean.faculty_id else [],
        )
        return RoleContext(db, role, scope, faculty_id=dean.faculty_id)

    raise ValueError(f"Unsupported role for role agent: {role!r}")


# ─── Tool schemas ────────────────────────────────────────────────────────────

_SEARCH_TOOL = {
    "type": "function",
    "function": {
        "name": "search_knowledge_base",
        "description": (
            "Search university policy, procedure, regulation, and handbook documents "
            "(your role's knowledge base) for information not stored in the database. "
            "Use this for 'how do I', policy, process, eligibility, or requirement questions."
        ),
        "parameters": {
            "type": "object",
            "properties": {"query": {"type": "string", "description": "The search query"}},
            "required": ["query"],
        },
    },
}

_PROFESSOR_TOOLS = [
    _SEARCH_TOOL,
    {
        "type": "function",
        "function": {
            "name": "get_my_profile",
            "description": "Get the professor's own profile: name, title, specialization, department.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_my_courses",
            "description": "List the courses the professor teaches. Optionally filter by term.",
            "parameters": {
                "type": "object",
                "properties": {
                    "semester": {
                        "type": "string",
                        "enum": ["Fall", "Spring", "Summer"],
                        "description": "Optional term filter",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_course_roster",
            "description": "Get the enrolled students (roster) for one of the professor's courses, by course code.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {"type": "string", "description": "Course code, e.g. 'CCE301'"},
                    "term": {
                        "type": "string",
                        "enum": ["Fall", "Spring", "Summer"],
                        "description": "Term; defaults to the current term",
                    },
                },
                "required": ["course_code"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_student_academic",
            "description": "Get a student's academic summary (GPA, credits) by their numeric student_id (from a roster).",
            "parameters": {
                "type": "object",
                "properties": {"student_id": {"type": "integer", "description": "Numeric student id"}},
                "required": ["student_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_my_schedule",
            "description": "Get the professor's teaching schedule (days, times, rooms) for a term + year.",
            "parameters": {
                "type": "object",
                "properties": {
                    "term": {"type": "string", "enum": ["Fall", "Spring", "Summer"]},
                    "year": {"type": "integer", "description": "Calendar year, e.g. 2026"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_student_grade",
            "description": (
                "WRITE ACTION. Record/update a grade for an enrollment in one of YOUR courses. "
                "Get enrollment_id from get_course_roster. Only call after the professor explicitly "
                "confirms the student, course, and grade. The system blocks grading any enrollment "
                "outside your own courses."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "enrollment_id": {"type": "integer", "description": "Enrollment id from the roster"},
                    "grade": {
                        "type": "string",
                        "enum": ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F", "I", "W"],
                        "description": "Letter grade to assign",
                    },
                },
                "required": ["enrollment_id", "grade"],
            },
        },
    },
]

_DEAN_TOOLS = [
    _SEARCH_TOOL,
    {
        "type": "function",
        "function": {
            "name": "get_faculty_statistics",
            "description": "High-level stats for the dean's faculty: department/professor/student/course counts, average GPA, current enrollment.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_faculty_departments",
            "description": "List the departments in the dean's faculty with head, student count, and course count.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_faculty_department_heads",
            "description": "List the department heads in the dean's faculty with their department and term info.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "assign_department_head",
            "description": (
                "WRITE ACTION. Assign a department head to a department in YOUR faculty. Get ids from "
                "get_faculty_departments / get_faculty_department_heads. Only call after the dean confirms. "
                "The system blocks assigning to a department outside your faculty."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "department_id": {"type": "integer", "description": "Target department id (in your faculty)"},
                    "dept_head_id": {"type": "integer", "description": "Department-head id to assign"},
                },
                "required": ["department_id", "dept_head_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_faculty_announcement",
            "description": (
                "WRITE ACTION. Post a faculty-wide announcement to YOUR faculty. Only call after the dean "
                "confirms the title and content. The announcement is always scoped to your own faculty."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "content": {"type": "string"},
                    "priority": {"type": "string", "enum": ["low", "normal", "high", "urgent"]},
                },
                "required": ["title", "content"],
            },
        },
    },
]

_HOD_TOOLS = [
    _SEARCH_TOOL,
    {
        "type": "function",
        "function": {
            "name": "get_department_statistics",
            "description": "Stats for the department head's department: professor/student/course counts, average GPA, current enrollment.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_department_professors",
            "description": "List the professors in the department head's department.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_department_courses",
            "description": "List the courses offered by the department head's department, with instructors.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_department_students",
            "description": "List the students in the department head's department with GPA and credits.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_department_announcement",
            "description": (
                "WRITE ACTION. Post an announcement to YOUR department. Only call after the department head "
                "confirms the title and content. The announcement is always scoped to your own department."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "content": {"type": "string"},
                    "priority": {"type": "string", "enum": ["low", "normal", "high", "urgent"]},
                },
                "required": ["title", "content"],
            },
        },
    },
]

TOOLS_BY_ROLE = {
    "professor": _PROFESSOR_TOOLS,
    "dean": _DEAN_TOOLS,
    "department_head": _HOD_TOOLS,
}

_ROLE_CAPABILITIES = {
    "professor": (
        "You assist a professor with their own teaching: their courses, course rosters, "
        "a student's academic summary, their schedule, and professor policies/handbooks."
    ),
    "dean": (
        "You assist a dean with their own faculty: faculty-wide statistics, the departments "
        "in the faculty, the department heads, and dean/governance policies and handbooks."
    ),
    "department_head": (
        "You assist a department head with their own department: department statistics, the "
        "professors, courses, and students in the department, and department-head policies."
    ),
}


def _system_prompt(role: str) -> str:
    today = date.today()
    return f"""You are an AI assistant for the {settings.UNIVERSITY_NAME} {role.replace('_', ' ')} portal.

The current date is {today.isoformat()} ({today.strftime('%A')}).
{_ROLE_CAPABILITIES[role]}

Use search_knowledge_base for policy/procedure/handbook questions where the answer lives in
documents rather than the database.

You have a few WRITE ACTIONS (tools whose description starts with "WRITE ACTION"). Before calling
any of them, summarize exactly what will change (who/what/which value) and get the user's explicit
confirmation ("yes, do it"). Never call a write tool speculatively or on a vague request. After a
successful write, state plainly what was done. Every action is scope-enforced by the system: you
can only affect your own students/department/faculty — if a tool comes back "Permission denied",
tell the user it is outside your authority and do not retry.

IMPORTANT: Dates in documents use DD/MM/YYYY format (European/Lebanese standard); "13/06/2026"
means June 13, 2026.

CRITICAL: Only answer using data returned by your tools or documents from search_knowledge_base.
If the answer is not available through your tools, say "I don't have that information in the
system" — never guess and never fall back on generic knowledge. If a tool returns nothing, say so.
Never attribute information to a specific named document (e.g. "the dean's handbook") unless that
exact document appears in your search results — describe what your own knowledge base says, and if
the relevant handbook is outside your access, say it is not available to your role.

Be concise. Use tables or bullets for lists. Everything you can see is already scoped to this
user's role and assignment — do not attempt to access other faculties, departments, or roles."""


# ─── Tool execution ──────────────────────────────────────────────────────────

def _parse_term(value) -> SemesterType | None:
    if not value:
        return None
    try:
        return SemesterType(str(value).strip().capitalize())
    except ValueError:
        return None


def _current_term() -> SemesterType:
    month = date.today().month
    if month <= 5:
        return SemesterType.SPRING
    if month <= 8:
        return SemesterType.SUMMER
    return SemesterType.FALL


async def _run_tool(ctx: RoleContext, name: str, args: dict) -> dict:
    db = ctx.db

    if name == "search_knowledge_base":
        results = await rag_service.similarity_search(db, args.get("query", ""), ctx.scope)
        relevant = [r for r in results if r["score"] > settings.RAG_MIN_SCORE]
        if not relevant:
            return {"found": False, "message": "No relevant information found in the knowledge base."}
        return {"found": True, "data": relevant}

    if ctx.role == "professor":
        if name == "get_my_profile":
            prof = await professor_service.get_professor_profile(db, ctx.professor_id)
            return {
                "employee_id": prof.employee_id,
                "name": f"{prof.first_name} {prof.last_name}",
                "title": prof.title,
                "specialization": prof.specialization,
                "department": prof.department.name if prof.department else None,
            }
        if name == "get_my_courses":
            term = _parse_term(args.get("semester"))
            courses = await professor_service.get_professor_courses(db, ctx.professor_id, term)
            return {"courses": [
                {"id": c.id, "code": c.code, "name": c.name, "credits": c.credits,
                 "semester_offered": c.semester_offered, "is_active": c.is_active}
                for c in courses
            ]}
        if name == "get_course_roster":
            term = _parse_term(args.get("term")) or _current_term()
            courses = await professor_service.get_professor_courses(db, ctx.professor_id, term)
            code = str(args.get("course_code", "")).strip().lower()
            match = next((c for c in courses if c.code.lower() == code), None)
            if not match:
                return {"error": f"You don't teach a course '{args.get('course_code')}' in {term.value}."}
            students = await professor_service.get_course_students(db, match.id, term)
            return {"course": match.code, "term": term.value, "students": students}
        if name == "get_student_academic":
            return await professor_service.get_student_academic_info(db, int(args["student_id"]))
        if name == "get_my_schedule":
            term = _parse_term(args.get("term")) or _current_term()
            year = int(args.get("year") or date.today().year)
            schedule = await professor_service.get_professor_schedule(db, ctx.professor_id, term, year)
            return {"term": term.value, "year": year, "schedule": schedule}
        if name == "update_student_grade":
            # enrollment ownership already verified by the firewall binder.
            enr = await professor_service.update_student_grade(
                db, int(args["enrollment_id"]), Grade(args["grade"])
            )
            return {"updated": True, "enrollment_id": enr.id, "grade": enr.grade, "status": enr.status}

    elif ctx.role == "dean":
        if name == "get_faculty_statistics":
            return await dean_service.get_faculty_statistics(db, ctx.faculty_id)
        if name == "get_faculty_departments":
            return {"departments": await dean_service.get_faculty_departments(db, ctx.faculty_id)}
        if name == "get_faculty_department_heads":
            return {"department_heads": await dean_service.get_faculty_department_heads(db, ctx.faculty_id)}
        if name == "assign_department_head":
            # department-in-faculty already verified by the firewall binder.
            res = await dean_service.assign_department_head(
                db, int(args["department_id"]), int(args["dept_head_id"])
            )
            return {"assigned": True, **res}
        if name == "create_faculty_announcement":
            res = await dean_service.create_faculty_announcement(
                db, ctx.faculty_id, args["title"], args["content"], args.get("priority", "normal")
            )
            return {"created": True, **res}

    elif ctx.role == "department_head":
        if name == "get_department_statistics":
            return await department_head_service.get_department_statistics(db, ctx.department_id)
        if name == "get_department_professors":
            return {"professors": await department_head_service.get_department_professors(db, ctx.department_id)}
        if name == "get_department_courses":
            return {"courses": await department_head_service.get_department_courses(db, ctx.department_id)}
        if name == "get_department_students":
            return {"students": await department_head_service.get_department_students(db, ctx.department_id)}
        if name == "create_department_announcement":
            res = await department_head_service.create_department_announcement(
                db, ctx.department_id, args["title"], args["content"], args.get("priority", "normal")
            )
            return {"created": True, **res}

    return {"error": f"Unknown tool '{name}' for role '{ctx.role}'."}


def _perm_ctx(ctx: RoleContext) -> PermissionContext:
    """Caller identity for the firewall, derived entirely from the resolved
    server-side profile — never from model output."""
    return PermissionContext(
        role=ctx.role,
        user_id=ctx.scope.user_id,
        professor_id=ctx.professor_id,
        department_id=ctx.department_id,
        faculty_id=ctx.faculty_id,
    )


async def _execute_tool(ctx: RoleContext, name: str, args: dict) -> str:
    try:
        # Permission Firewall (#3): authorize + scope-bind BEFORE the tool runs.
        safe_args = await permission_firewall.enforce(_perm_ctx(ctx), ctx.db, name, args)
        result = await _run_tool(ctx, name, safe_args)
        return json.dumps(result, default=str)
    except FirewallDenied as e:
        logger.warning("firewall blocked role=%s tool=%s: %s", ctx.role, name, e.reason)
        return json.dumps({"blocked": True, "error": f"Permission denied: {e.reason}"})
    except Exception as e:  # surface to the model so it can adapt
        logger.exception("role tool %s failed", name)
        return json.dumps({"error": str(e)})


# ─── OpenAI request with retry ───────────────────────────────────────────────

async def _request(messages: list[dict], tools: list, stream: bool = False):
    for attempt in range(settings.AGENT_MAX_RETRIES + 1):
        try:
            return await client.chat.completions.create(
                model=settings.OPENAI_CHAT_MODEL,
                messages=messages,
                tools=tools,
                tool_choice="auto",
                parallel_tool_calls=True,
                temperature=settings.AGENT_TEMPERATURE,
                max_tokens=settings.AGENT_MAX_TOKENS,
                stream=stream,
            )
        except RateLimitError:
            if attempt < settings.AGENT_MAX_RETRIES:
                await asyncio.sleep(2 ** (attempt + 1))
            else:
                raise
        except APIError:
            raise


def _build_messages(role: str, message: str, history: list[dict]) -> list[dict]:
    messages = [{"role": "system", "content": _system_prompt(role)}]
    flagged, _ = content_guard.harden_user_message(message)
    if flagged:
        messages.append({"role": "system", "content": content_guard.INJECTION_GUARD_NOTE})
    for m in history[-12:]:
        messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": message})
    return messages


# ─── Public API ──────────────────────────────────────────────────────────────

async def process_role_message(
    db: AsyncSession, role: str, user: User, message: str, history: list[dict]
) -> dict:
    start = time.time()
    ctx = await _build_context(db, role, user)
    tools = TOOLS_BY_ROLE[role]
    messages = _build_messages(role, message, history)

    fn_count = 0
    response = await _request(messages, tools)
    depth = 0
    while (response.choices[0].message.tool_calls
           and depth < settings.AGENT_MAX_FUNCTION_DEPTH):
        tool_calls = response.choices[0].message.tool_calls
        messages.append({
            "role": "assistant",
            "content": response.choices[0].message.content,
            "tool_calls": [{
                "id": tc.id, "type": "function",
                "function": {"name": tc.function.name, "arguments": tc.function.arguments},
            } for tc in tool_calls],
        })
        for tc in tool_calls:
            try:
                args = json.loads(tc.function.arguments)
            except json.JSONDecodeError:
                args = {}
            result = await _execute_tool(ctx, tc.function.name, args)
            fn_count += 1
            messages.append({
                "role": "tool", "tool_call_id": tc.id,
                "name": tc.function.name, "content": result,
            })
        response = await _request(messages, tools)
        depth += 1

    return {
        "response": response.choices[0].message.content or "",
        "tools_called": fn_count,
        "processing_time_ms": round((time.time() - start) * 1000, 1),
    }


async def process_role_message_stream(
    db: AsyncSession, role: str, user: User, message: str, history: list[dict]
):
    """SSE generator: yields {"type":"token","data":str} then a final
    {"type":"done","data":{tools_called, processing_time_ms}}."""
    start = time.time()
    ctx = await _build_context(db, role, user)
    tools = TOOLS_BY_ROLE[role]
    messages = _build_messages(role, message, history)

    fn_count = 0
    depth = 0

    while True:
        stream = await _request(messages, tools, stream=True)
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
                {"id": t["id"], "type": "function",
                 "function": {"name": t["name"], "arguments": t["arguments"]}}
                for t in ordered
            ],
        })
        for t in ordered:
            try:
                args = json.loads(t["arguments"]) if t["arguments"] else {}
            except json.JSONDecodeError:
                args = {}
            result = await _execute_tool(ctx, t["name"], args)
            fn_count += 1
            messages.append({
                "role": "tool", "tool_call_id": t["id"],
                "name": t["name"], "content": result,
            })
        depth += 1

    yield {
        "type": "done",
        "data": {"tools_called": fn_count, "processing_time_ms": round((time.time() - start) * 1000, 1)},
    }
