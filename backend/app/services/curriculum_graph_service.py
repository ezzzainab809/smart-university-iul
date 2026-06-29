"""Curriculum Knowledge Graph — Foundation layer (Enhancement #4).

Lifts the relational curriculum tables (``courses``, ``prerequisites``,
``degree_plan_courses``, ``student_enrollments``) into an explicit directed
acyclic graph (DAG) so the system can answer *structural* questions that plain
row lookups cannot:

* the full **transitive prerequisite closure** of a course (everything you must
  pass, directly or indirectly, before you can take it);
* the set of courses a student is **eligible to take right now** (the "available
  now" frontier);
* the **critical path** / **minimum number of semesters** needed to finish a
  degree plan, respecting prerequisite ordering and a per-semester credit cap;
* which courses are structural **bottlenecks** — the ones that gate the most
  downstream courses, so a failure there hurts the most.

Nodes are courses. A prerequisite row ``(course_id, prerequisite_course_id)``
becomes a directed edge ``prerequisite -> course`` ("you must take the
prerequisite before the course"). The graph algorithms below are intentionally
hand-rolled (DFS closure, Kahn topological sort, longest-path DP, greedy layered
scheduling) so the logic is fully inspectable and explainable in the report —
no external graph library.

The Student Competency Model (#2) consumes this layer for eligibility and
structural-difficulty signals. The Course Recommendation Engine (#5) lives here
too, as a thin scoring layer (``get_course_recommendations``) that ranks the
eligibility frontier rather than as a separate engine.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.course import Course, Prerequisite
from app.models.degree_plan import DegreePlanCourse
from app.models.enrollment import StudentEnrollment
from app.models.student import Student

# A course counts as "passed" when the enrollment is completed and the grade is
# not a failing / non-credit mark. Mirrors student_service.check_prerequisites.
NON_PASSING_GRADES = {"F", "I", "W"}

# Typical full-time credit ceiling used when estimating minimum semesters.
DEFAULT_MAX_CREDITS_PER_SEMESTER = 18


# --------------------------------------------------------------------------- #
# In-memory graph
# --------------------------------------------------------------------------- #
@dataclass
class CourseNode:
    id: int
    code: str
    name: str
    credits: int
    department_id: int | None


@dataclass
class CurriculumGraph:
    """An in-memory prerequisite DAG over the course catalog.

    ``prereqs[c]``  = set of courses that are *direct* prerequisites of ``c``.
    ``unlocks[c]``  = set of courses that list ``c`` as a direct prerequisite
                      (i.e. the courses ``c`` directly unlocks).
    """

    nodes: dict[int, CourseNode] = field(default_factory=dict)
    prereqs: dict[int, set[int]] = field(default_factory=dict)
    unlocks: dict[int, set[int]] = field(default_factory=dict)

    # ---- construction -----------------------------------------------------
    def add_course(self, node: CourseNode) -> None:
        self.nodes[node.id] = node
        self.prereqs.setdefault(node.id, set())
        self.unlocks.setdefault(node.id, set())

    def add_prerequisite(self, course_id: int, prerequisite_id: int) -> None:
        # Ignore dangling references to courses that aren't in the graph.
        if course_id not in self.nodes or prerequisite_id not in self.nodes:
            return
        self.prereqs[course_id].add(prerequisite_id)
        self.unlocks[prerequisite_id].add(course_id)

    def by_code(self, code: str) -> CourseNode | None:
        code = code.strip().upper()
        for node in self.nodes.values():
            if node.code.upper() == code:
                return node
        return None

    # ---- structural queries ----------------------------------------------
    def transitive_prerequisites(self, course_id: int) -> set[int]:
        """Every course that must be passed before ``course_id`` (full closure)."""
        seen: set[int] = set()
        stack = list(self.prereqs.get(course_id, ()))
        while stack:
            cur = stack.pop()
            if cur in seen:
                continue
            seen.add(cur)
            stack.extend(self.prereqs.get(cur, ()))
        return seen

    def transitive_unlocks(self, course_id: int) -> set[int]:
        """Every course that (directly or indirectly) depends on ``course_id``."""
        seen: set[int] = set()
        stack = list(self.unlocks.get(course_id, ()))
        while stack:
            cur = stack.pop()
            if cur in seen:
                continue
            seen.add(cur)
            stack.extend(self.unlocks.get(cur, ()))
        return seen

    def is_eligible(self, course_id: int, passed: set[int]) -> bool:
        """True when every direct prerequisite of ``course_id`` is in ``passed``."""
        return self.prereqs.get(course_id, set()) <= passed

    def available_frontier(
        self, passed: set[int], taken: set[int], among: set[int] | None = None
    ) -> list[int]:
        """Courses eligible to enroll in *now*: all prerequisites satisfied,
        not already passed or in progress. Restricted to ``among`` if given."""
        candidates = among if among is not None else set(self.nodes)
        return [
            cid
            for cid in candidates
            if cid not in taken
            and cid not in passed
            and self.is_eligible(cid, passed)
        ]

    def topological_order(self, among: set[int] | None = None) -> list[int]:
        """Kahn's algorithm over ``among`` (default: whole graph). Courses with
        a prerequisite cycle are dropped from the result."""
        scope = among if among is not None else set(self.nodes)
        indeg = {c: len(self.prereqs.get(c, set()) & scope) for c in scope}
        queue = [c for c, d in indeg.items() if d == 0]
        order: list[int] = []
        while queue:
            cur = queue.pop()
            order.append(cur)
            for nxt in self.unlocks.get(cur, set()):
                if nxt in indeg:
                    indeg[nxt] -= 1
                    if indeg[nxt] == 0:
                        queue.append(nxt)
        return order

    def critical_path(self, among: set[int] | None = None) -> list[int]:
        """Longest prerequisite chain within ``among`` — the sequence of courses
        that *cannot* be parallelized and therefore lower-bounds graduation
        time. Returned ordered prerequisite -> dependent."""
        scope = among if among is not None else set(self.nodes)
        order = self.topological_order(scope)
        best_len: dict[int, int] = {}
        parent: dict[int, int | None] = {}
        for cid in order:
            chosen_parent = None
            chosen_len = 0
            for pre in self.prereqs.get(cid, set()) & scope:
                if best_len.get(pre, 0) > chosen_len:
                    chosen_len = best_len[pre]
                    chosen_parent = pre
            best_len[cid] = chosen_len + 1
            parent[cid] = chosen_parent
        if not best_len:
            return []
        end = max(best_len, key=lambda c: best_len[c])
        path: list[int] = []
        cur: int | None = end
        while cur is not None:
            path.append(cur)
            cur = parent.get(cur)
        path.reverse()
        return path

    def min_semesters(
        self,
        among: set[int],
        already_passed: set[int] | None = None,
        max_credits: int = DEFAULT_MAX_CREDITS_PER_SEMESTER,
    ) -> list[list[int]]:
        """Greedy layered schedule of ``among`` (minus ``already_passed``) into
        semesters, respecting prerequisites and a per-semester credit cap.
        Within a semester, courses that unlock more downstream work are picked
        first. Returns the list of semesters, each a list of course ids."""
        passed = set(already_passed or set())
        remaining = {c for c in among if c not in passed}
        semesters: list[list[int]] = []
        guard = 0
        while remaining and guard <= len(among) + 1:
            guard += 1
            eligible = [
                c
                for c in remaining
                if (self.prereqs.get(c, set()) & among) <= passed
            ]
            if not eligible:
                break  # remaining courses are blocked by a cycle / missing prereq
            # Prefer structural bottlenecks first, then heavier courses.
            eligible.sort(
                key=lambda c: (
                    len(self.transitive_unlocks(c)),
                    self.nodes[c].credits,
                ),
                reverse=True,
            )
            term: list[int] = []
            load = 0
            for c in eligible:
                credits = self.nodes[c].credits or 0
                if load + credits <= max_credits or not term:
                    term.append(c)
                    load += credits
            semesters.append(term)
            passed.update(term)
            remaining.difference_update(term)
        return semesters

    def bottlenecks(self, among: set[int] | None = None) -> list[tuple[int, int]]:
        """Courses ranked by how many other courses they (transitively) gate.
        Returns ``[(course_id, downstream_count), ...]`` descending."""
        scope = among if among is not None else set(self.nodes)
        scored = [
            (c, len(self.transitive_unlocks(c) & scope))
            for c in scope
        ]
        scored = [s for s in scored if s[1] > 0]
        scored.sort(key=lambda s: s[1], reverse=True)
        return scored


# --------------------------------------------------------------------------- #
# Loaders — relational tables -> graph
# --------------------------------------------------------------------------- #
async def load_graph(db: AsyncSession) -> CurriculumGraph:
    """Build the full catalog prerequisite DAG in a fixed number of queries."""
    graph = CurriculumGraph()

    courses = (await db.execute(select(Course).where(Course.is_active.is_(True)))).unique().scalars().all()
    for c in courses:
        graph.add_course(
            CourseNode(
                id=c.id,
                code=c.code,
                name=c.name,
                credits=c.credits,
                department_id=c.department_id,
            )
        )

    edges = (await db.execute(select(Prerequisite))).unique().scalars().all()
    for e in edges:
        graph.add_prerequisite(e.course_id, e.prerequisite_course_id)

    return graph


async def _plan_course_ids(db: AsyncSession, degree_plan_id: int) -> set[int]:
    rows = (
        await db.execute(
            select(DegreePlanCourse.course_id).where(
                DegreePlanCourse.degree_plan_id == degree_plan_id
            )
        )
    ).scalars().all()
    return set(rows)


async def _student_progress(
    db: AsyncSession, student_id: int
) -> tuple[set[int], set[int]]:
    """Return ``(passed_ids, taken_ids)`` for a student. ``passed`` = completed
    with a passing grade; ``taken`` = any enrollment (used to avoid recommending
    in-progress courses)."""
    enrollments = (
        await db.execute(
            select(StudentEnrollment).where(
                StudentEnrollment.student_id == student_id
            )
        )
    ).unique().scalars().all()
    passed: set[int] = set()
    taken: set[int] = set()
    for e in enrollments:
        taken.add(e.course_id)
        if e.status == "completed" and (e.grade or "") not in NON_PASSING_GRADES:
            passed.add(e.course_id)
    return passed, taken


def _course_brief(node: CourseNode) -> dict:
    return {
        "course_id": node.id,
        "code": node.code,
        "name": node.name,
        "credits": node.credits,
    }


# --------------------------------------------------------------------------- #
# Public service API (JSON-friendly, used by router + agent tools)
# --------------------------------------------------------------------------- #
async def get_prerequisite_tree(db: AsyncSession, course_code: str) -> dict:
    """Full prerequisite structure of a course: nested direct tree, the flat
    transitive closure, and the chain depth (how many sequential terms of
    prerequisites stand in front of it)."""
    graph = await load_graph(db)
    node = graph.by_code(course_code)
    if not node:
        raise NotFoundError(f"Course with code '{course_code}' not found")

    def build(cid: int, seen: frozenset[int]) -> dict:
        n = graph.nodes[cid]
        children = []
        for pre in sorted(graph.prereqs.get(cid, set())):
            if pre in seen:  # cycle guard
                continue
            children.append(build(pre, seen | {pre}))
        return {**_course_brief(n), "prerequisites": children}

    closure = graph.transitive_prerequisites(node.id)
    # Chain depth = length of the longest prereq path ending at this course.
    sub = closure | {node.id}
    depth = max(len(graph.critical_path(sub)) - 1, 0) if closure else 0

    return {
        "course": _course_brief(node),
        "tree": build(node.id, frozenset({node.id})),
        "all_prerequisites": [
            _course_brief(graph.nodes[c]) for c in sorted(closure)
        ],
        "total_prerequisite_courses": len(closure),
        "prerequisite_chain_depth": depth,
    }


async def get_available_courses(db: AsyncSession, student_id: int) -> dict:
    """The 'available now' frontier for a student: catalog courses whose
    prerequisites are all satisfied and that the student hasn't taken yet,
    split into in-plan vs. other-department offerings."""
    student = (
        await db.execute(select(Student).where(Student.id == student_id))
    ).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError(f"Student {student_id} not found")

    graph = await load_graph(db)
    passed, taken = await _student_progress(db, student_id)
    plan_ids = (
        await _plan_course_ids(db, student.degree_plan_id)
        if student.degree_plan_id
        else set()
    )

    frontier = graph.available_frontier(passed, taken)
    in_plan, other = [], []
    for cid in frontier:
        brief = _course_brief(graph.nodes[cid])
        (in_plan if cid in plan_ids else other).append(brief)

    in_plan.sort(key=lambda c: c["code"])
    other.sort(key=lambda c: c["code"])
    return {
        "student_id": student_id,
        "passed_count": len(passed),
        "available_in_degree_plan": in_plan,
        "available_other": other,
        "total_available": len(frontier),
    }


# --------------------------------------------------------------------------- #
# Course recommendation — a thin scoring layer over the eligibility frontier.
#
# This is *not* a separate engine; it is the graph's ranking of the courses it
# already deems eligible. Eligibility (every prerequisite satisfied) is the
# hard gate — only the frontier is ever scored. Among those, each course gets a
# transparent weighted score fusing three signals: how much the course counts
# toward the degree (graph + degree plan), how much downstream work it unlocks
# (graph structure), and how well it fits the student's demonstrated strengths
# (Competency Model #2). The weights are explicit and the per-course breakdown
# is returned, so the ranking is fully explainable.
# --------------------------------------------------------------------------- #
RECOMMENDATION_WEIGHTS = {
    "degree_requirement": 0.40,  # in the student's degree plan vs. elsewhere
    "structural_leverage": 0.30,  # how many downstream courses it unlocks
    "competency_fit": 0.30,  # match to the student's demonstrated strengths
}
_OFF_PLAN_PRIORITY = 0.3  # a course outside the degree plan still has some value
_NEUTRAL_FIT = 0.5  # when we have no competency signal for a course


async def get_course_recommendations(
    db: AsyncSession, student_id: int, limit: int = 5
) -> dict:
    """Rank the student's eligible-now courses by a transparent weighted score.

    Only courses on the eligibility frontier (all prerequisites satisfied) are
    considered. Each is scored by ``RECOMMENDATION_WEIGHTS`` over three signals,
    and every result carries the score breakdown plus a plain-language reason."""
    # Lazy import: competency_service imports this module, so importing it at
    # module load time would be a circular import.
    from app.services import competency_service as comp
    from app.services import skill_taxonomy as tax

    student = (
        await db.execute(select(Student).where(Student.id == student_id))
    ).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError(f"Student {student_id} not found")

    graph = await load_graph(db)
    passed, taken = await _student_progress(db, student_id)
    plan_ids = (
        await _plan_course_ids(db, student.degree_plan_id)
        if student.degree_plan_id
        else set()
    )
    frontier = graph.available_frontier(passed, taken)
    if not frontier:
        return {"student_id": student_id, "recommendations": [],
                "weights": RECOMMENDATION_WEIGHTS, "total_eligible": 0}

    # Competency signals: per-domain proficiency + course -> taught skills.
    fingerprint = await comp.get_skill_fingerprint(db, student_id)
    domain_prof = {d["domain"]: d["proficiency"] for d in fingerprint["domains"]}
    skill_map = await comp._course_skill_map(db)

    def competency_fit(code: str) -> float:
        """Weighted average of the student's proficiency across the domains the
        course teaches. Neutral when we have no signal for it."""
        skills = skill_map.get(code, {})
        num = den = 0.0
        for skill, weight in skills.items():
            domain = tax.SKILL_TO_DOMAIN.get(skill)
            if domain is None:
                continue
            num += weight * domain_prof.get(domain, _NEUTRAL_FIT)
            den += weight
        return round(num / den, 3) if den else _NEUTRAL_FIT

    # Structural leverage, normalized so the most-unlocking eligible course = 1.
    leverage_raw = {cid: len(graph.transitive_unlocks(cid)) for cid in frontier}
    max_leverage = max(leverage_raw.values()) or 1

    w = RECOMMENDATION_WEIGHTS
    ranked = []
    for cid in frontier:
        node = graph.nodes[cid]
        in_plan = cid in plan_ids
        req = 1.0 if in_plan else _OFF_PLAN_PRIORITY
        leverage = round(leverage_raw[cid] / max_leverage, 3)
        fit = competency_fit(node.code)
        score = round(
            w["degree_requirement"] * req
            + w["structural_leverage"] * leverage
            + w["competency_fit"] * fit,
            3,
        )
        reasons = [
            "counts toward your degree plan" if in_plan
            else "an elective outside your degree plan",
        ]
        if leverage_raw[cid]:
            reasons.append(f"unlocks {leverage_raw[cid]} later course(s)")
        reasons.append(
            f"fits your demonstrated strengths ({fit})" if fit >= _NEUTRAL_FIT
            else f"would stretch you in less-practiced areas ({fit})"
        )
        ranked.append({
            **_course_brief(node),
            "score": score,
            "in_degree_plan": in_plan,
            "breakdown": {
                "degree_requirement": req,
                "structural_leverage": leverage,
                "competency_fit": fit,
            },
            "why": "; ".join(reasons) + ".",
        })

    ranked.sort(key=lambda c: (c["score"], c["code"]), reverse=True)
    return {
        "student_id": student_id,
        "total_eligible": len(frontier),
        "weights": w,
        "recommendations": ranked[:limit],
    }


async def get_graduation_path(
    db: AsyncSession,
    student_id: int,
    max_credits: int = DEFAULT_MAX_CREDITS_PER_SEMESTER,
) -> dict:
    """Structural graduation forecast for a student: remaining required courses,
    a prerequisite-respecting semester-by-semester schedule, the minimum number
    of semesters that schedule takes, and the critical (non-parallelizable)
    path through what's left."""
    student = (
        await db.execute(select(Student).where(Student.id == student_id))
    ).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError(f"Student {student_id} not found")
    if not student.degree_plan_id:
        raise NotFoundError("Student has no degree plan assigned")

    graph = await load_graph(db)
    passed, _ = await _student_progress(db, student_id)
    plan_ids = await _plan_course_ids(db, student.degree_plan_id)
    # Only schedule plan courses that actually exist in the active catalog graph.
    plan_ids &= set(graph.nodes)

    remaining = {c for c in plan_ids if c not in passed}
    schedule = graph.min_semesters(plan_ids, already_passed=passed, max_credits=max_credits)
    crit = graph.critical_path(remaining)
    credits_remaining = sum(graph.nodes[c].credits or 0 for c in remaining)

    return {
        "student_id": student_id,
        "courses_remaining": len(remaining),
        "credits_remaining": credits_remaining,
        "min_semesters_remaining": len(schedule),
        "critical_path": [_course_brief(graph.nodes[c]) for c in crit],
        "critical_path_length": len(crit),
        "suggested_schedule": [
            {
                "semester": i + 1,
                "courses": [_course_brief(graph.nodes[c]) for c in term],
                "credits": sum(graph.nodes[c].credits or 0 for c in term),
            }
            for i, term in enumerate(schedule)
        ],
    }


async def get_bottleneck_courses(
    db: AsyncSession, department_id: int | None = None, limit: int = 10
) -> dict:
    """The courses that gate the most downstream work — high-leverage points
    where a failure or a teaching-quality problem has outsized impact. Useful
    for HoD/dean oversight. Scoped to a department when given."""
    graph = await load_graph(db)
    scope = (
        {c for c, n in graph.nodes.items() if n.department_id == department_id}
        if department_id is not None
        else None
    )
    ranked = graph.bottlenecks(scope)[:limit]
    return {
        "department_id": department_id,
        "bottlenecks": [
            {**_course_brief(graph.nodes[cid]), "unlocks_downstream": count}
            for cid, count in ranked
        ],
    }


async def get_degree_plan_structure(
    db: AsyncSession,
    degree_plan_id: int,
    max_credits: int = DEFAULT_MAX_CREDITS_PER_SEMESTER,
) -> dict:
    """Whole-plan structural summary: topological levels, critical path, the
    theoretical minimum number of semesters, and bottleneck courses. This is
    the 'structural truth' view the recommendation engine and dashboards lean
    on."""
    graph = await load_graph(db)
    plan_ids = await _plan_course_ids(db, degree_plan_id) & set(graph.nodes)
    if not plan_ids:
        raise NotFoundError(f"Degree plan {degree_plan_id} has no catalog courses")

    schedule = graph.min_semesters(plan_ids, max_credits=max_credits)
    crit = graph.critical_path(plan_ids)
    ranked = graph.bottlenecks(plan_ids)[:5]
    total_credits = sum(graph.nodes[c].credits or 0 for c in plan_ids)

    return {
        "degree_plan_id": degree_plan_id,
        "total_courses": len(plan_ids),
        "total_credits": total_credits,
        "min_semesters": len(schedule),
        "critical_path": [_course_brief(graph.nodes[c]) for c in crit],
        "critical_path_length": len(crit),
        "top_bottlenecks": [
            {**_course_brief(graph.nodes[cid]), "unlocks_downstream": count}
            for cid, count in ranked
        ],
    }
