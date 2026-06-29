"""Curriculum knowledge-graph service.

Lifts the relational curriculum (courses + the `prerequisites` table) into an
explicit prerequisite DAG and provides library-free, explainable graph
algorithms on top of it, plus a scored course-recommendation engine.

Nodes are courses; a directed edge ``prereq -> course`` means "prereq must be
completed before course". The algorithms are intentionally hand-rolled (no
graph library) so every result is transparent and defensible:

- transitive prerequisite closure  (what must I take *before* X)   — DFS
- transitive unlocks / downstream   (what does X open up)           — reverse DFS
- bottleneck ranking                (which courses unlock the most) — sort by unlocks
- critical path                      (min sequential terms)          — longest-path DP
- minimum-semester plan             (prereq-respecting, credit-cap)  — greedy layering
- scored recommendations            (degree-need + structural leverage)

All functions return plain JSON-serializable dicts/lists so they can be wrapped
directly as agent tools or HTTP responses. They reuse the eligibility helpers in
``registration_service`` so the "what can I take" rules stay in one place.
"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.course import Course, Prerequisite
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.models.student import Student
from app.services import competency_service
from app.services import registration_service as reg
from app.services import skill_taxonomy as tax


# ── Graph loading ───────────────────────────────────────────────────────────


class _Graph:
    """In-memory snapshot of the prerequisite DAG plus course metadata."""

    def __init__(self) -> None:
        # prereq_of[c] = set of courses that must be completed before c
        self.prereq_of: dict[int, set[int]] = {}
        # unlocks[p] = set of courses that have p as a (direct) prerequisite
        self.unlocks: dict[int, set[int]] = {}
        # course_id -> {code, name, credits, department_id, is_active}
        self.info: dict[int, dict] = {}
        self.by_code: dict[str, int] = {}

    def code(self, cid: int) -> str | None:
        info = self.info.get(cid)
        return info["code"] if info else None


async def _load_graph(db: AsyncSession) -> _Graph:
    """Load every course and every prerequisite edge into an in-memory DAG."""
    g = _Graph()

    course_rows = (await db.execute(
        select(
            Course.id, Course.code, Course.name,
            Course.credits, Course.department_id, Course.is_active,
        )
    )).all()
    for cid, code, name, credits, dept_id, is_active in course_rows:
        g.info[cid] = {
            "code": code,
            "name": name,
            "credits": credits,
            "department_id": dept_id,
            "is_active": is_active,
        }
        g.by_code[code] = cid

    edge_rows = (await db.execute(
        select(Prerequisite.course_id, Prerequisite.prerequisite_course_id)
    )).all()
    for course_id, prereq_id in edge_rows:
        g.prereq_of.setdefault(course_id, set()).add(prereq_id)
        g.unlocks.setdefault(prereq_id, set()).add(course_id)

    return g


def _transitive(adj: dict[int, set[int]], start: int) -> set[int]:
    """All nodes reachable from ``start`` along ``adj`` (excluding start)."""
    seen: set[int] = set()
    stack = list(adj.get(start, ()))
    while stack:
        n = stack.pop()
        if n in seen:
            continue
        seen.add(n)
        stack.extend(adj.get(n, ()))
    return seen


def _resolve_course(g: _Graph, course_code: str) -> int:
    cid = g.by_code.get(course_code)
    if cid is None:
        raise NotFoundError(f"Course with code '{course_code}' not found")
    return cid


def _brief(g: _Graph, cid: int) -> dict:
    info = g.info.get(cid, {})
    return {"code": info.get("code"), "name": info.get("name")}


# ── Prerequisite closure & unlocks ──────────────────────────────────────────


async def prerequisite_tree(db: AsyncSession, course_code: str) -> dict:
    """Return the direct and full (transitive) set of prerequisites for a course."""
    g = await _load_graph(db)
    cid = _resolve_course(g, course_code)
    direct = sorted(g.prereq_of.get(cid, set()))
    allp = sorted(_transitive(g.prereq_of, cid))
    return {
        "course": _brief(g, cid),
        "direct_prerequisites": [_brief(g, p) for p in direct],
        "all_prerequisites": [_brief(g, p) for p in allp],
        "total_required_before": len(allp),
    }


async def course_unlocks(db: AsyncSession, course_code: str) -> dict:
    """Return the courses that ``course_code`` unlocks (directly and transitively)."""
    g = await _load_graph(db)
    cid = _resolve_course(g, course_code)
    direct = sorted(g.unlocks.get(cid, set()))
    allu = sorted(_transitive(g.unlocks, cid))
    return {
        "course": _brief(g, cid),
        "direct_unlocks": [_brief(g, c) for c in direct],
        "all_unlocks": [_brief(g, c) for c in allu],
        "unlock_count": len(allu),
    }


# ── Bottleneck ranking ──────────────────────────────────────────────────────


async def bottleneck_courses(
    db: AsyncSession, department_id: int | None = None, limit: int = 10
) -> list[dict]:
    """Rank courses by how many other courses they transitively unlock.
    A high count means the course is a 'gateway' that gates much of the
    curriculum, so a failure/delay there is costly."""
    g = await _load_graph(db)
    ranked: list[dict] = []
    for cid, info in g.info.items():
        if department_id is not None and info["department_id"] != department_id:
            continue
        count = len(_transitive(g.unlocks, cid))
        if count == 0:
            continue
        ranked.append({
            "code": info["code"],
            "name": info["name"],
            "unlocks": count,
        })
    ranked.sort(key=lambda r: (-r["unlocks"], r["code"]))
    return ranked[:limit]


# ── Critical path (minimum sequential terms) ────────────────────────────────


def _longest_chain(
    prereq_of: dict[int, set[int]], nodes: set[int]
) -> tuple[int, list[int]]:
    """Longest prerequisite chain within ``nodes``. Returns (length, path)
    where path runs root-prerequisite -> ... -> deepest course."""
    memo: dict[int, tuple[int, list[int]]] = {}

    def dfs(c: int) -> tuple[int, list[int]]:
        if c in memo:
            return memo[c]
        best_len, best_path = 1, [c]
        for p in prereq_of.get(c, ()):
            if p not in nodes:
                continue
            length, path = dfs(p)
            if length + 1 > best_len:
                best_len, best_path = length + 1, path + [c]
        memo[c] = (best_len, best_path)
        return memo[c]

    best: tuple[int, list[int]] = (0, [])
    for c in nodes:
        length, path = dfs(c)
        if length > best[0]:
            best = (length, path)
    return best


async def critical_path(
    db: AsyncSession, degree_plan_id: int | None = None
) -> dict:
    """The longest prerequisite chain = the minimum number of sequential
    semesters required if each course in the chain is taken one term apart.
    If ``degree_plan_id`` is given, the chain is restricted to that plan's
    courses; otherwise the whole catalogue is considered."""
    g = await _load_graph(db)
    if degree_plan_id is not None:
        rows = (await db.execute(
            select(DegreePlanCourse.course_id)
            .where(DegreePlanCourse.degree_plan_id == degree_plan_id)
        )).all()
        nodes = {r[0] for r in rows}
    else:
        nodes = set(g.info.keys())

    length, path = _longest_chain(g.prereq_of, nodes)
    return {
        "minimum_sequential_terms": length,
        "longest_chain": [_brief(g, c) for c in path],
    }


# ── Minimum-semester plan (prereq-respecting, credit-capped) ─────────────────


async def min_semester_plan(db: AsyncSession, student_id: int) -> dict:
    """Lay out the student's *remaining* required courses across future
    semesters, respecting prerequisites and the degree plan's per-semester
    credit cap, using greedy layered scheduling (earliest term first)."""
    student = (await db.execute(
        select(Student)
        .where(Student.id == student_id)
    )).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError("Student not found")
    if not student.degree_plan_id:
        raise NotFoundError("Student has no degree plan assigned")

    g = await _load_graph(db)

    # Courses in the plan, and the per-semester credit cap.
    plan_rows = (await db.execute(
        select(DegreePlanCourse.course_id, DegreePlanCourse.semester_number)
        .where(DegreePlanCourse.degree_plan_id == student.degree_plan_id)
    )).all()
    plan_ids = {r[0] for r in plan_rows}
    sem_num = {cid: (s if s is not None else 99) for cid, s in plan_rows}
    max_credits = 21
    dp = await db.get(DegreePlan, student.degree_plan_id)
    if dp and dp.max_credits_per_semester:
        max_credits = dp.max_credits_per_semester

    passed = await reg._passed_course_ids(db, student_id)
    in_progress = await reg._in_progress_course_ids(db, student_id)
    satisfied = set(passed) | set(in_progress)

    remaining = [
        cid for cid in plan_ids
        if cid not in passed and cid not in in_progress
    ]

    semesters: list[dict] = []
    guard = 0
    while remaining and guard < 50:
        guard += 1
        # Order candidates by intended plan semester, then code, for stability.
        remaining.sort(key=lambda c: (sem_num.get(c, 99), g.info.get(c, {}).get("code", "")))
        layer: list[int] = []
        layer_credits = 0
        for cid in remaining:
            prereqs = g.prereq_of.get(cid, set())
            if not all(p in satisfied for p in prereqs):
                continue
            credits = g.info.get(cid, {}).get("credits", 3)
            if layer_credits + credits > max_credits:
                continue
            layer.append(cid)
            layer_credits += credits
        if not layer:
            break  # remaining courses are blocked (missing external prereqs)
        for cid in layer:
            remaining.remove(cid)
        satisfied |= set(layer)
        semesters.append({
            "term": len(semesters) + 1,
            "courses": [
                {**_brief(g, c), "credits": g.info.get(c, {}).get("credits", 3)}
                for c in layer
            ],
            "credits": layer_credits,
        })

    blocked = [_brief(g, c) for c in remaining]
    return {
        "semesters_remaining": len(semesters),
        "plan": semesters,
        "blocked_courses": blocked,  # non-empty only if prereqs can't be met
    }


# ── Scored course recommendations ───────────────────────────────────────────


async def recommend_courses(
    db: AsyncSession, student_id: int, top_n: int = 5
) -> list[dict]:
    """Score the courses the student is *eligible* to take right now and return
    the top ``top_n``. Eligibility (prereqs met, not already passed, offered this
    term, within year, ...) is delegated to ``registration_service`` — it is a
    hard gate, not a scoring factor. Among eligible courses we rank by:

        score = 0.4 * degree_requirement
              + 0.3 * structural_leverage
              + 0.3 * competency_fit

    where ``degree_requirement`` rewards required (non-elective) plan courses,
    ``structural_leverage`` rewards courses that unlock the most future courses,
    and ``competency_fit`` rewards courses aligned with the student's demonstrated
    skill domains (from the competency model). When the student has no competency
    signal yet (no completed courses), ``competency_fit`` is neutral (0.5).
    """
    g = await _load_graph(db)

    # Which plan courses are electives? (for the degree_requirement factor)
    student = (await db.execute(
        select(Student).where(Student.id == student_id)
    )).unique().scalar_one_or_none()
    if not student or not student.degree_plan_id:
        return []
    elective_rows = (await db.execute(
        select(DegreePlanCourse.course_id, DegreePlanCourse.is_elective)
        .where(DegreePlanCourse.degree_plan_id == student.degree_plan_id)
    )).all()
    is_elective = {cid: bool(e) for cid, e in elective_rows}

    # Eligible-now courses (reuses all the registration rules).
    try:
        eligible = await reg.get_eligible_courses(db, student_id)
    except Exception:
        # No current/open semester, no degree plan, etc. — nothing to recommend.
        return []
    if not eligible:
        return []

    # Normalize leverage by the maximum unlock-count across the catalogue so the
    # factor lands in [0, 1].
    max_unlocks = max(
        (len(_transitive(g.unlocks, cid)) for cid in g.info), default=0
    )

    # Factor 3 inputs — the student's per-domain proficiency (competency model).
    prof_map = await competency_service.proficiency_by_domain(db, student_id)
    has_competency_signal = any(v > 0 for v in prof_map.values())

    scored: list[dict] = []
    for ec in eligible:
        cid = ec.course.id
        # Factor 1 — degree requirement.
        if cid not in is_elective:
            degree_requirement = 0.3  # not in plan (shouldn't usually happen)
        elif is_elective[cid]:
            degree_requirement = 0.6
        else:
            degree_requirement = 1.0
        # Factor 2 — structural leverage.
        unlock_count = len(_transitive(g.unlocks, cid))
        leverage = (unlock_count / max_unlocks) if max_unlocks else 0.0
        # Factor 3 — competency fit: exposure-weighted average of the student's
        # proficiency across the domains this course teaches. Neutral (0.5) when
        # the student has no competency signal yet, or the course is untagged.
        domain_weights = tax.COURSE_DOMAIN_WEIGHTS.get(ec.course.code)
        if not has_competency_signal or not domain_weights:
            competency_fit = 0.5
        else:
            total_w = sum(domain_weights.values())
            competency_fit = (
                sum(prof_map.get(d, 0.0) * w for d, w in domain_weights.items())
                / total_w
            ) if total_w else 0.5

        score = (
            0.4 * degree_requirement
            + 0.3 * leverage
            + 0.3 * competency_fit
        )

        # Plain-language explanation.
        if unlock_count > 0:
            sample = sorted(g.unlocks.get(cid, set()))[:3]
            sample_codes = ", ".join(g.code(s) for s in sample if g.code(s))
            why_leverage = (
                f"unlocks {unlock_count} later course(s)"
                + (f" (e.g. {sample_codes})" if sample_codes else "")
            )
        else:
            why_leverage = "does not gate other courses"
        why_req = (
            "a required course in your degree plan"
            if degree_requirement == 1.0
            else "an elective in your degree plan"
            if degree_requirement == 0.6
            else "not part of your degree plan"
        )
        why = f"It is {why_req} and {why_leverage}."
        if has_competency_signal and domain_weights and competency_fit >= 0.6:
            why += " It also aligns with your strongest skill areas."

        scored.append({
            "code": ec.course.code,
            "name": ec.course.name,
            "credits": ec.course.credits,
            "score": round(score, 3),
            "factors": {
                "degree_requirement": round(degree_requirement, 3),
                "structural_leverage": round(leverage, 3),
                "competency_fit": round(competency_fit, 3),
            },
            "why": why,
        })

    scored.sort(key=lambda r: (-r["score"], r["code"]))
    return scored[:top_n]
