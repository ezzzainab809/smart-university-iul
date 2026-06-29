"""Prediction layer of the Student Competency Model (Enhancement #2, sub-part 3).

Two complementary signals:

* **Explainable rules** (always on): at-risk factors, GPA trend, and
  graduation-readiness computed transparently from the student's own record and
  the curriculum graph. Every output carries the reason that produced it, which
  is what the user-facing assistant surfaces.
* **OULAD model** (when ``app/ml/artifacts/oulad_at_risk.joblib`` exists): a real
  scikit-learn classifier trained on public data (see ``app.ml.oulad_pipeline``)
  scoring the student on the four transfer features. Reported alongside the
  rules as a second opinion; the model's holdout AUC/F1 lives in its metrics.

The explainable layer means the feature degrades gracefully when the model
artifact isn't present (e.g. before training).
"""

from __future__ import annotations

import logging
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.course import Course
from app.models.enrollment import StudentEnrollment
from app.models.student import Student
from app.services import curriculum_graph_service as cg
from app.services.competency_service import GRADE_POINTS, NON_PASSING

logger = logging.getLogger(__name__)

_MODEL_PATH = Path(__file__).resolve().parent.parent / "ml" / "artifacts" / "oulad_at_risk.joblib"
_model_cache: dict | None = None
_model_loaded = False


def _load_model() -> dict | None:
    global _model_cache, _model_loaded
    if _model_loaded:
        return _model_cache
    _model_loaded = True
    if _MODEL_PATH.exists():
        try:
            import joblib

            _model_cache = joblib.load(_MODEL_PATH)
            logger.info("Loaded OULAD at-risk model (%s)", _model_cache.get("metrics", {}).get("roc_auc"))
        except Exception as e:  # noqa: BLE001
            logger.warning("Could not load OULAD model: %s", e)
            _model_cache = None
    return _model_cache


async def _gather(db: AsyncSession, student_id: int):
    student = (
        await db.execute(select(Student).where(Student.id == student_id))
    ).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError(f"Student {student_id} not found")
    rows = (
        await db.execute(
            select(StudentEnrollment, Course)
            .join(Course, Course.id == StudentEnrollment.course_id)
            .where(StudentEnrollment.student_id == student_id)
        )
    ).unique().all()
    return student, rows


def _gpa(points_credits: list[tuple[float, int]]) -> float:
    tot_c = sum(c for _, c in points_credits)
    return round(sum(p * c for p, c in points_credits) / tot_c, 3) if tot_c else 0.0


def _trend(rows) -> dict:
    """Compare the most recent completed term's GPA to the cumulative GPA."""
    completed = [
        (r, c) for r, c in rows
        if r.status == "completed" and r.grade in GRADE_POINTS
    ]
    if not completed:
        return {"direction": "unknown", "recent_gpa": None, "cumulative_gpa": None}
    cumulative = _gpa([(GRADE_POINTS[r.grade], c.credits) for r, c in completed])
    # group by semester, order by earliest enrolled_at within term
    by_term: dict[str, list] = {}
    for r, c in completed:
        by_term.setdefault(r.semester, []).append((r, c))
    # order terms by the max enrolled_at seen in them
    terms = sorted(by_term, key=lambda t: max(r.enrolled_at for r, _ in by_term[t]))
    recent_term = terms[-1]
    recent_gpa = _gpa([(GRADE_POINTS[r.grade], c.credits) for r, c in by_term[recent_term]])
    delta = recent_gpa - cumulative
    direction = "improving" if delta > 0.2 else "declining" if delta < -0.2 else "stable"
    return {
        "direction": direction,
        "recent_term": recent_term,
        "recent_gpa": recent_gpa,
        "cumulative_gpa": cumulative,
        "delta": round(delta, 3),
    }


async def predict_at_risk(db: AsyncSession, student_id: int) -> dict:
    """Explainable at-risk assessment (+ OULAD model probability when available)."""
    student, rows = await _gather(db, student_id)

    completed = [(r, c) for r, c in rows if r.status == "completed" and r.grade in GRADE_POINTS]
    cumulative_gpa = _gpa([(GRADE_POINTS[r.grade], c.credits) for r, c in completed])
    failed = [c.code for r, c in rows if (r.grade == "F" or r.status == "failed")]
    withdrawn = [c.code for r, c in rows if r.status == "withdrawn" or r.grade == "W"]
    attempted = len(rows)
    completion_ratio = round(len([r for r, _ in rows if r.status == "completed"]) / attempted, 3) if attempted else 0.0

    trend = _trend(rows)

    # bottleneck courses the student failed hurt the most
    graph = await cg.load_graph(db)
    bott = {graph.nodes[cid].code: n for cid, n in graph.bottlenecks()}
    failed_bottlenecks = [code for code in failed if bott.get(code, 0) >= 3]

    # ---- explainable scoring ------------------------------------------------
    factors: list[dict] = []
    score = 0.0
    if completed and cumulative_gpa < 2.0:
        score += 0.45; factors.append({"factor": "low_gpa", "detail": f"Cumulative GPA {cumulative_gpa} is below 2.0", "weight": 0.45})
    elif completed and cumulative_gpa < 2.5:
        score += 0.2; factors.append({"factor": "borderline_gpa", "detail": f"Cumulative GPA {cumulative_gpa} is below 2.5", "weight": 0.2})
    if failed:
        w = min(0.3, 0.12 * len(failed))
        score += w; factors.append({"factor": "failed_courses", "detail": f"{len(failed)} failed course(s): {', '.join(failed)}", "weight": round(w, 2)})
    if failed_bottlenecks:
        score += 0.15; factors.append({"factor": "failed_bottleneck", "detail": f"Failed gateway course(s): {', '.join(failed_bottlenecks)}", "weight": 0.15})
    if len(withdrawn) >= 2:
        score += 0.15; factors.append({"factor": "multiple_withdrawals", "detail": f"{len(withdrawn)} withdrawals: {', '.join(withdrawn)}", "weight": 0.15})
    if trend["direction"] == "declining":
        score += 0.2; factors.append({"factor": "declining_gpa", "detail": f"Recent term GPA {trend['recent_gpa']} vs cumulative {trend['cumulative_gpa']}", "weight": 0.2})
    if attempted >= 3 and completion_ratio < 0.6:
        score += 0.1; factors.append({"factor": "low_completion", "detail": f"Only {int(completion_ratio*100)}% of attempted courses completed", "weight": 0.1})

    score = round(min(score, 1.0), 3)
    level = "high" if score >= 0.5 else "moderate" if score >= 0.25 else "low"

    result = {
        "student_id": student_id,
        "risk_level": level,
        "risk_score": score,
        "cumulative_gpa": cumulative_gpa,
        "gpa_trend": trend,
        "completion_ratio": completion_ratio,
        "failed_courses": failed,
        "withdrawn_courses": withdrawn,
        "factors": factors or [{"factor": "none", "detail": "No risk indicators detected.", "weight": 0.0}],
        "model": None,
    }

    # ---- OULAD model second opinion ----------------------------------------
    model_bundle = _load_model()
    if model_bundle:
        import numpy as np

        studied_credits = sum(c.credits for _, c in rows)
        num_prev_attempts = len(failed) + len(withdrawn)
        early_avg_score = cumulative_gpa / 4.0 * 100.0
        feats = np.array([[studied_credits, num_prev_attempts, early_avg_score, completion_ratio]], dtype=float)
        proba = float(model_bundle["model"].predict_proba(feats)[0, 1])
        result["model"] = {
            "source": "OULAD RandomForest",
            "at_risk_probability": round(proba, 3),
            "holdout_roc_auc": model_bundle.get("metrics", {}).get("roc_auc"),
            "holdout_f1": model_bundle.get("metrics", {}).get("f1"),
            "features_used": {
                "studied_credits": studied_credits,
                "num_of_prev_attempts": num_prev_attempts,
                "early_avg_score": round(early_avg_score, 1),
                "early_submission_ratio": completion_ratio,
            },
        }

    return result


async def graduation_readiness(db: AsyncSession, student_id: int) -> dict:
    """On-track / behind assessment from the curriculum graph + expected year."""
    path = await cg.get_graduation_path(db, student_id)
    student = (
        await db.execute(select(Student).where(Student.id == student_id))
    ).unique().scalar_one_or_none()

    min_sem = path["min_semesters_remaining"]
    status = "on_track"
    note = f"{path['courses_remaining']} courses / {path['credits_remaining']} credits left; ~{min_sem} semester(s) at a full load."
    if student and student.expected_graduation_year:
        # ~2 semesters per academic year
        from datetime import date
        years_left = student.expected_graduation_year - date.today().year
        sem_budget = max(years_left * 2, 0)
        if sem_budget and min_sem > sem_budget:
            status = "behind"
            note += f" Expected to graduate by {student.expected_graduation_year} (~{sem_budget} semesters), but the prerequisite chain needs {min_sem}."
        elif sem_budget:
            note += f" Within the expected {student.expected_graduation_year} timeline."
    return {
        "student_id": student_id,
        "status": status,
        "min_semesters_remaining": min_sem,
        "credits_remaining": path["credits_remaining"],
        "courses_remaining": path["courses_remaining"],
        "note": note,
    }
