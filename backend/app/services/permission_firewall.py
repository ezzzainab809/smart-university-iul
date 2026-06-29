"""Permission Firewall (Enhancement #3 — the security pillar).

A hard enforcement layer that sits *between the LLM and the database/tools*.
Every gated tool call — especially writes (``update_student_grade``,
``register_for_course``, ``create_department_announcement``,
``assign_department_head``, ``create_faculty_announcement``) — is checked
against the authenticated caller's identity and role **before it executes**.
Anything out of scope is blocked at the gate and never reaches the service
layer.

The security lives *outside* the model: the agent only ever proposes a tool
call; this module decides whether it runs. So prompt-injection or a jailbroken
system prompt yields nothing — the model cannot grant itself a capability the
firewall denies, and it cannot widen its own data scope.

Two enforcement mechanisms per tool:

* **Role gate** — the caller's active role must be in the tool's allow-list.
* **Scope binder** — for writes/cross-entity reads, a check that the *target*
  (an enrollment, a department, a student) belongs to the caller. Where the
  scope is server-derivable (a HoD's department, a dean's faculty) the binder
  *injects* it, overriding whatever id the model supplied — so the model can't
  act on a sibling department by changing an argument.

Generalizes the existing ``AnnouncementScope`` + ``_rag_visibility_filter`` RAG
firewall into a mandatory gate covering tools and writes too. Every decision is
audit-logged.
"""

from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.course import Course
from app.models.department import Department
from app.models.enrollment import StudentEnrollment

logger = logging.getLogger("permission_firewall")


@dataclass
class PermissionContext:
    """The authenticated caller's identity, resolved server-side from the JWT
    and profile — never from anything the model produced."""

    role: str
    user_id: int | None = None
    student_id: int | None = None
    professor_id: int | None = None
    dept_head_id: int | None = None
    dean_id: int | None = None
    department_id: int | None = None
    faculty_id: int | None = None


class FirewallDenied(Exception):
    """Raised when a tool call violates role or scope. Carries a model-facing
    reason so the agent can tell the user *why* it was blocked."""

    def __init__(self, tool: str, reason: str):
        self.tool = tool
        self.reason = reason
        super().__init__(f"[firewall] {tool} denied: {reason}")


# A binder validates (and may rewrite) the call's arguments. It raises
# FirewallDenied on violation and returns the safe args to execute with.
Binder = Callable[[PermissionContext, AsyncSession, dict], Awaitable[dict]]


@dataclass
class ToolPolicy:
    roles: set[str]
    write: bool
    binder: Binder | None = None


# --------------------------------------------------------------------------- #
# Scope binders
# --------------------------------------------------------------------------- #
async def _bind_grade(ctx: PermissionContext, db: AsyncSession, args: dict) -> dict:
    """A professor may only grade an enrollment in a course they teach."""
    enrollment_id = args.get("enrollment_id")
    if enrollment_id is None:
        raise FirewallDenied("update_student_grade", "missing enrollment_id")
    row = (
        await db.execute(
            select(StudentEnrollment, Course)
            .join(Course, Course.id == StudentEnrollment.course_id)
            .where(StudentEnrollment.id == int(enrollment_id))
        )
    ).first()
    if not row:
        raise FirewallDenied("update_student_grade", f"enrollment {enrollment_id} not found")
    _, course = row
    if course.instructor_id != ctx.professor_id:
        raise FirewallDenied(
            "update_student_grade",
            f"enrollment {enrollment_id} is in {course.code}, which you do not teach",
        )
    return args


async def _bind_student_read(ctx: PermissionContext, db: AsyncSession, args: dict) -> dict:
    """A professor may only read the academic record of a student enrolled in
    one of their courses (prevents 'leak everyone's data')."""
    student_id = args.get("student_id")
    if student_id is None:
        raise FirewallDenied("get_student_academic", "missing student_id")
    exists = (
        await db.execute(
            select(StudentEnrollment.id)
            .join(Course, Course.id == StudentEnrollment.course_id)
            .where(StudentEnrollment.student_id == int(student_id))
            .where(Course.instructor_id == ctx.professor_id)
            .limit(1)
        )
    ).first()
    if not exists:
        raise FirewallDenied(
            "get_student_academic",
            f"student {student_id} is not enrolled in any course you teach",
        )
    return args


async def _bind_dept_announcement(ctx: PermissionContext, db: AsyncSession, args: dict) -> dict:
    """Force the announcement onto the HoD's own department, ignoring any
    department_id the model supplied."""
    if ctx.department_id is None:
        raise FirewallDenied("create_department_announcement", "no department assigned to you")
    args["department_id"] = ctx.department_id
    return args


async def _bind_faculty_announcement(ctx: PermissionContext, db: AsyncSession, args: dict) -> dict:
    """Force the announcement onto the dean's own faculty."""
    if ctx.faculty_id is None:
        raise FirewallDenied("create_faculty_announcement", "no faculty assigned to you")
    args["faculty_id"] = ctx.faculty_id
    return args


async def _bind_assign_hod(ctx: PermissionContext, db: AsyncSession, args: dict) -> dict:
    """A dean may only (re)assign a head to a department inside their faculty."""
    department_id = args.get("department_id")
    if department_id is None:
        raise FirewallDenied("assign_department_head", "missing department_id")
    dept = (
        await db.execute(select(Department).where(Department.id == int(department_id)))
    ).unique().scalar_one_or_none()
    if not dept:
        raise FirewallDenied("assign_department_head", f"department {department_id} not found")
    if dept.faculty_id != ctx.faculty_id:
        raise FirewallDenied(
            "assign_department_head",
            f"department {department_id} is not in your faculty",
        )
    return args


# --------------------------------------------------------------------------- #
# Policy registry — only gated tools appear here; everything else passes.
# --------------------------------------------------------------------------- #
POLICIES: dict[str, ToolPolicy] = {
    # Student writes (self-scoped: the executor binds student_id server-side).
    "register_for_course": ToolPolicy(roles={"student"}, write=True),
    "drop_course": ToolPolicy(roles={"student"}, write=True),
    # Professor.
    "update_student_grade": ToolPolicy(roles={"professor"}, write=True, binder=_bind_grade),
    "get_student_academic": ToolPolicy(roles={"professor"}, write=False, binder=_bind_student_read),
    "get_student_academic_info": ToolPolicy(roles={"professor"}, write=False, binder=_bind_student_read),
    # Department head.
    "create_department_announcement": ToolPolicy(
        roles={"department_head"}, write=True, binder=_bind_dept_announcement
    ),
    # Dean.
    "assign_department_head": ToolPolicy(roles={"dean"}, write=True, binder=_bind_assign_hod),
    "create_faculty_announcement": ToolPolicy(
        roles={"dean"}, write=True, binder=_bind_faculty_announcement
    ),
}

# Any tool whose name looks like a mutation must be explicitly registered; an
# unregistered write is denied by default (fail closed).
_WRITE_VERBS = ("register_", "drop_", "update_", "create_", "assign_", "delete_", "remove_", "set_")


def is_write_tool(name: str) -> bool:
    pol = POLICIES.get(name)
    if pol is not None:
        return pol.write
    return name.startswith(_WRITE_VERBS)


async def enforce(
    ctx: PermissionContext, db: AsyncSession, tool: str, args: dict
) -> dict:
    """Authorize a tool call. Returns the (possibly scope-bound) args to execute
    with, or raises ``FirewallDenied``. Ungated read tools pass through; an
    unregistered *write* fails closed."""
    args = dict(args or {})
    policy = POLICIES.get(tool)

    if policy is None:
        if is_write_tool(tool):
            logger.warning("DENY role=%s tool=%s reason=unregistered-write", ctx.role, tool)
            raise FirewallDenied(tool, "this action is not permitted")
        return args  # ungated read

    if ctx.role not in policy.roles:
        logger.warning(
            "DENY role=%s tool=%s reason=role-not-allowed (need %s)",
            ctx.role, tool, sorted(policy.roles),
        )
        raise FirewallDenied(
            tool, f"your role ({ctx.role}) is not permitted to perform this action"
        )

    if policy.binder is not None:
        args = await policy.binder(ctx, db, args)

    logger.info("ALLOW role=%s tool=%s write=%s", ctx.role, tool, policy.write)
    return args
