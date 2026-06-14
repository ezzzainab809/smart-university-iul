"""Manual smoke test for the Student Competency Model (Enhancement #2).

Prints the full profile for a student: skill fingerprint, specialization +
career recommendation, at-risk assessment (explainable factors + OULAD model
probability), and graduation readiness.

Usage:
    python -m scripts.test_competency            # student id 1
    python -m scripts.test_competency 2          # student id 2
"""

import asyncio
import sys

from app.database import async_session, engine
from app.services import competency_predictor as cp
from app.services import competency_service as cs


def _h(title: str) -> None:
    print("\n" + "=" * 64 + f"\n  {title}\n" + "=" * 64)


async def main(student_id: int) -> None:
    async with async_session() as db:
        _h(f"SKILL FINGERPRINT — student {student_id}")
        fp = await cs.get_skill_fingerprint(db, student_id)
        print(f"passed courses: {fp['passed_courses']} | skills demonstrated: {fp['skills_demonstrated']}")
        print("\ntop skills (skill — mastery / exposure):")
        for s in fp["top_skills"]:
            print(f"  {s['skill']:24} {s['mastery']:.2f} / {s['exposure']:.2f}   [{s['domain']}]")
        print("\ndomains (strongest first):")
        for d in fp["domains"]:
            print(f"  {d['label']:38} proficiency {d['proficiency']:.2f}  strength {d['strength']:.2f}")

        _h("RECOMMENDATION")
        rec = await cs.get_recommendation(db, student_id)
        rs = rec["recommended_specialization"]
        if rs:
            print(f"recommended specialization: {rs['label']}\n  {rs['why']}")
        for sp in rec["specializations"]:
            nxt = ", ".join(c["code"] for c in sp["available_next_courses"]) or "(none available now)"
            print(f"  - {sp['label']:38} next: {nxt}")
        print("\ncareer alignment:")
        for c in rec["career_alignment"]:
            print(f"  {c['career']:34} -> {c['aligned_domain']} ({c['alignment_score']:.2f})")

        _h("AT-RISK ASSESSMENT")
        risk = await cp.predict_at_risk(db, student_id)
        print(f"risk level: {risk['risk_level'].upper()}  (score {risk['risk_score']})")
        print(f"cumulative GPA: {risk['cumulative_gpa']} | trend: {risk['gpa_trend']['direction']} | completion: {risk['completion_ratio']}")
        print("explainable factors:")
        for f in risk["factors"]:
            print(f"  - {f['factor']:20} (w={f['weight']}) {f['detail']}")
        if risk["model"]:
            m = risk["model"]
            print(f"\nOULAD model second opinion: at-risk probability {m['at_risk_probability']}")
            print(f"  holdout ROC-AUC {m['holdout_roc_auc']} | F1 {m['holdout_f1']}")
            print(f"  features: {m['features_used']}")
        else:
            print("\nOULAD model: not loaded (train with `python -m app.ml.train_oulad`)")

        _h("GRADUATION READINESS")
        rd = await cp.graduation_readiness(db, student_id)
        print(f"status: {rd['status']}\n{rd['note']}")
    await engine.dispose()


if __name__ == "__main__":
    sid = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    asyncio.run(main(sid))
