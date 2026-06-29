"""Pillar 1 — HCF (ours) vs plain RAG, and the Layer-3 router (Enhancement #1, #10).

Two experiments:

1. **Answer quality.** Every question is answered twice — once by the full HCF
   agent (routing + structured-data tools + retrieval) and once by a faithful
   *plain RAG* baseline (retrieve top-k chunks -> single LLM call, no tools, no
   structured data, no routing). An impartial LLM judge scores each answer
   against an authoritative ground truth for accuracy, hallucination, and
   relevance; we also record end-to-end latency.

2. **Layer-3 router.** The intent classifier is scored on a held-out labeled
   query set (distinct from its prototype centroids) for accuracy + a confusion
   matrix — the intrinsic quality of the genuinely-new component.
"""

from __future__ import annotations

import logging

from openai import AsyncOpenAI

from app.config import settings
from app.services import agent_service, rag_service, university_service
from app.services.function_executor import FunctionExecutor
from app.services.hcf_router import Intent, classify

from eval.common import Timer, judge_answer, mean
from eval.datasets.hcf_questions import EvalQuestion, QUESTIONS, STUDENT_ID, quick_subset

logger = logging.getLogger("eval.hcf")
_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

_PLAIN_RAG_SYSTEM = (
    "You are a university assistant. Answer the student's question using ONLY the "
    "context documents provided below. If the answer is not contained in the "
    "context, say you don't have that information — do NOT use outside knowledge "
    "and do NOT make up facts, names, numbers, dates, or course codes."
)


# --------------------------------------------------------------------------- #
# Systems under test
# --------------------------------------------------------------------------- #
async def plain_rag_answer(db, student_id: int, query: str) -> tuple[str, float, dict]:
    """Baseline: standard retrieve-then-generate. Same corpus + scope the HCF
    agent's retrieval tool would use, but no structured tools and no routing."""
    scope = await university_service.build_announcement_scope_for_student(db, student_id)
    with Timer() as t:
        chunks = await rag_service.similarity_search(db, query, scope)
        relevant = [c for c in chunks if c["score"] > settings.RAG_MIN_SCORE]
        context = "\n\n---\n\n".join(
            f"[{c['source']}]\n{c['content']}" for c in relevant
        ) or "(no relevant documents found)"
        resp = await _client.chat.completions.create(
            model=settings.OPENAI_CHAT_MODEL,
            messages=[
                {"role": "system", "content": _PLAIN_RAG_SYSTEM},
                {"role": "user", "content": f"CONTEXT DOCUMENTS:\n{context}\n\nQUESTION: {query}"},
            ],
            temperature=settings.AGENT_TEMPERATURE,
            max_tokens=settings.AGENT_MAX_TOKENS,
        )
    answer = resp.choices[0].message.content or ""
    return answer, t.ms, {"chunks_retrieved": len(relevant)}


async def hcf_answer(db, student_id: int, q: EvalQuestion) -> tuple[str, float, dict]:
    """The full HCF system: the real student agent (Layer 1+2+3)."""
    result = await agent_service.process_message(
        db=db, user_id=student_id, student_id=student_id,
        message=q.question, conversation_history=[],
    )
    meta = {
        "function_calls": result["function_calls_executed"],
        "intent": result.get("hcf_routing", {}).get("intent"),
        "sources": len(result.get("sources", [])),
    }
    return result["response"], result["processing_time_ms"], meta


async def ground_truth(db, student_id: int, q: EvalQuestion) -> str:
    """Authoritative reference for the judge: live structured data for personal/
    planning questions, the authored doc fact for policy questions."""
    if q.truth_tool:
        ex = FunctionExecutor(db, student_id)
        return await ex.execute(q.truth_tool, dict(q.truth_args))  # JSON string
    return q.truth or ""


# --------------------------------------------------------------------------- #
# Experiment 1 — answer quality
# --------------------------------------------------------------------------- #
def _agg(records: list[dict], system: str) -> dict:
    return {
        "accuracy": mean([r[system]["judge"]["accuracy"] for r in records]),
        "hallucination_rate": mean(
            [1.0 if r[system]["judge"]["hallucinated"] else 0.0 for r in records]
        ),
        "relevance": mean([r[system]["judge"]["relevance"] for r in records]),
        "latency_ms": mean([r[system]["latency_ms"] for r in records]),
    }


async def run_answer_quality(db, quick: bool = False) -> dict:
    questions = quick_subset() if quick else QUESTIONS
    records: list[dict] = []
    logger.info("HCF answer-quality: %d questions x 2 systems", len(questions))

    for i, q in enumerate(questions, 1):
        truth = await ground_truth(db, STUDENT_ID, q)

        hcf_ans, hcf_ms, hcf_meta = await hcf_answer(db, STUDENT_ID, q)
        rag_ans, rag_ms, rag_meta = await plain_rag_answer(db, STUDENT_ID, q.question)

        hcf_judge = await judge_answer(q.question, truth, hcf_ans)
        rag_judge = await judge_answer(q.question, truth, rag_ans)

        records.append({
            "id": q.id, "intent": q.intent, "question": q.question,
            "rag_reachable": q.rag_reachable, "ground_truth": truth[:1500],
            "hcf": {"answer": hcf_ans, "latency_ms": hcf_ms, "meta": hcf_meta, "judge": hcf_judge},
            "plain_rag": {"answer": rag_ans, "latency_ms": rag_ms, "meta": rag_meta, "judge": rag_judge},
        })
        logger.info("  [%d/%d] %s acc hcf=%.2f rag=%.2f", i, len(questions), q.id,
                    hcf_judge["accuracy"] or 0, rag_judge["accuracy"] or 0)

    # per-intent slices
    per_intent: dict[str, dict] = {}
    for intent in sorted({r["intent"] for r in records}):
        sub = [r for r in records if r["intent"] == intent]
        per_intent[intent] = {"n": len(sub), "hcf": _agg(sub, "hcf"), "plain_rag": _agg(sub, "plain_rag")}

    # the headline gap: questions a document-only system cannot reach
    unreachable = [r for r in records if not r["rag_reachable"]]
    policy = [r for r in records if r["rag_reachable"]]

    return {
        "n_questions": len(records),
        "systems": {"hcf": _agg(records, "hcf"), "plain_rag": _agg(records, "plain_rag")},
        "structured_subset": {  # personal/planning/navigation — RAG cannot reach
            "n": len(unreachable),
            "hcf": _agg(unreachable, "hcf") if unreachable else None,
            "plain_rag": _agg(unreachable, "plain_rag") if unreachable else None,
        },
        "policy_subset": {  # pure document QA — parity zone
            "n": len(policy),
            "hcf": _agg(policy, "hcf") if policy else None,
            "plain_rag": _agg(policy, "plain_rag") if policy else None,
        },
        "per_intent": per_intent,
        "records": records,
    }


# --------------------------------------------------------------------------- #
# Experiment 2 — Layer-3 router classifier
# --------------------------------------------------------------------------- #
# Held-out labeled queries, deliberately different from the router's prototype
# centroids, so this measures generalization rather than memorization.
_ROUTER_LABELED: list[tuple[str, Intent]] = [
    ("show me my grade point average", Intent.PERSONAL_ACADEMIC),
    ("do I owe any money on my account", Intent.PERSONAL_ACADEMIC),
    ("which classes do I have on Monday", Intent.PERSONAL_ACADEMIC),
    ("how did I do last semester", Intent.PERSONAL_ACADEMIC),
    ("what classes am I allowed to enroll in", Intent.PLANNING),
    ("how long until I finish my degree", Intent.PLANNING),
    ("what should I study to specialize in AI", Intent.PLANNING),
    ("is CCE310 something I can take yet", Intent.PLANNING),
    ("please enroll me in the operating systems course", Intent.ACTION),
    ("take me out of my math class", Intent.ACTION),
    ("add the database systems course to my schedule", Intent.ACTION),
    ("what topics does the computer networks course cover", Intent.COURSE_CATALOG),
    ("how many credit hours is the AI course worth", Intent.COURSE_CATALOG),
    ("list the courses offered by the computer engineering department", Intent.COURSE_CATALOG),
    ("what is the procedure to get an official transcript", Intent.POLICY_PROCEDURE),
    ("until when can I drop a class without penalty", Intent.POLICY_PROCEDURE),
    ("what are the rules if I miss too many lectures", Intent.POLICY_PROCEDURE),
    ("how do I apply for financial aid", Intent.POLICY_PROCEDURE),
    ("which floor is the cafeteria on", Intent.CAMPUS_NAVIGATION),
    ("how do I get to the admissions building", Intent.CAMPUS_NAVIGATION),
    ("hey there", Intent.SMALLTALK),
    ("thanks a lot for the help", Intent.SMALLTALK),
    ("what kinds of things can you help me with", Intent.SMALLTALK),
]


async def run_router_eval() -> dict:
    labels = [i.value for i in [
        Intent.PERSONAL_ACADEMIC, Intent.PLANNING, Intent.ACTION, Intent.COURSE_CATALOG,
        Intent.POLICY_PROCEDURE, Intent.CAMPUS_NAVIGATION, Intent.SMALLTALK,
    ]]
    idx = {lab: k for k, lab in enumerate(labels)}
    confusion = [[0] * len(labels) for _ in labels]
    records, correct = [], 0

    for text, gold in _ROUTER_LABELED:
        intent, conf, method, _alts = await classify(text)
        pred = intent.value
        # GENERAL is a fallback bucket; map it to the gold for scoring only if it
        # would have widened — but here we score the concrete predicted intent.
        ok = pred == gold.value
        correct += int(ok)
        if gold.value in idx and pred in idx:
            confusion[idx[gold.value]][idx[pred]] += 1
        records.append({"query": text, "gold": gold.value, "pred": pred,
                        "confidence": round(conf, 3), "method": method, "correct": ok})

    # macro F1 from the confusion matrix
    per_f1 = {}
    for lab in labels:
        i = idx[lab]
        tp = confusion[i][i]
        fp = sum(confusion[r][i] for r in range(len(labels))) - tp
        fn = sum(confusion[i]) - tp
        prec = tp / (tp + fp) if (tp + fp) else 0.0
        rec = tp / (tp + fn) if (tp + fn) else 0.0
        per_f1[lab] = round(2 * prec * rec / (prec + rec), 4) if (prec + rec) else 0.0

    present = [per_f1[lab] for lab in labels if sum(confusion[idx[lab]]) > 0]
    return {
        "n": len(_ROUTER_LABELED),
        "accuracy": round(correct / len(_ROUTER_LABELED), 4),
        "macro_f1": round(sum(present) / len(present), 4) if present else 0.0,
        "labels": labels,
        "confusion": confusion,
        "per_intent_f1": per_f1,
        "records": records,
    }


async def run(db, quick: bool = False) -> dict:
    quality = await run_answer_quality(db, quick=quick)
    router = await run_router_eval()
    return {"answer_quality": quality, "router": router}
