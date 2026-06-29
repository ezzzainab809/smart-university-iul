"""Shared evaluation utilities: paths, IO, timing, and the LLM judge."""

from __future__ import annotations

import json
import logging
import time
from dataclasses import asdict, is_dataclass
from pathlib import Path
from typing import Any

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger("eval")

# --------------------------------------------------------------------------- #
# Output layout
# --------------------------------------------------------------------------- #
EVAL_DIR = Path(__file__).resolve().parent
RESULTS_DIR = EVAL_DIR / "results"
FIGURES_DIR = RESULTS_DIR / "figures"
RAW_DIR = RESULTS_DIR / "raw"
REPORT_PATH = RESULTS_DIR / "EVALUATION_RESULTS.md"


def ensure_dirs() -> None:
    for d in (RESULTS_DIR, FIGURES_DIR, RAW_DIR):
        d.mkdir(parents=True, exist_ok=True)


def save_json(name: str, payload: Any) -> Path:
    ensure_dirs()
    path = RAW_DIR / f"{name}.json"
    path.write_text(json.dumps(payload, indent=2, default=_json_default), encoding="utf-8")
    return path


def load_json(name: str) -> Any | None:
    path = RAW_DIR / f"{name}.json"
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _json_default(o: Any):
    if is_dataclass(o):
        return asdict(o)
    if isinstance(o, set):
        return sorted(o)
    return str(o)


# --------------------------------------------------------------------------- #
# Timing
# --------------------------------------------------------------------------- #
class Timer:
    """Context manager that records elapsed wall-clock milliseconds."""

    def __enter__(self) -> "Timer":
        self._t0 = time.perf_counter()
        return self

    def __exit__(self, *exc) -> None:
        self.ms = round((time.perf_counter() - self._t0) * 1000, 1)


# --------------------------------------------------------------------------- #
# LLM judge
# --------------------------------------------------------------------------- #
# Judging model. Defaults to the same small model the system uses (cheap and
# fast); bump to a stronger model (e.g. "gpt-4o") for a less self-biased judge.
# The judge bias is acknowledged explicitly in the report's limitations.
JUDGE_MODEL = "gpt-4o-mini"

_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

_JUDGE_SYSTEM = (
    "You are a strict, impartial grader of a university assistant's answers. You "
    "are given the QUESTION, a GROUND-TRUTH reference (authoritative facts the "
    "answer must agree with), and the ASSISTANT ANSWER. Grade ONLY against the "
    "ground truth, not your own knowledge. Return strict JSON with keys:\n"
    '  "accuracy": 0..1 (1 = fully correct and complete vs the ground truth; '
    "0 = wrong/empty; partial credit allowed),\n"
    '  "hallucinated": true|false (true if the answer asserts a concrete fact '
    "that contradicts or is unsupported by the ground truth — e.g. invents a "
    "GPA, course code, room, deadline),\n"
    '  "relevance": 1..5 (does it actually address the question, 5 = directly),\n'
    '  "reason": one short sentence.\n'
    "Output JSON only, no prose."
)


async def judge_answer(question: str, ground_truth: str, answer: str) -> dict:
    """Score one answer against a ground-truth reference. Returns a dict with
    accuracy/hallucinated/relevance/reason; degrades to a null score on error."""
    user = (
        f"QUESTION:\n{question}\n\n"
        f"GROUND-TRUTH REFERENCE:\n{ground_truth}\n\n"
        f"ASSISTANT ANSWER:\n{answer or '(empty answer)'}"
    )
    try:
        resp = await _client.chat.completions.create(
            model=JUDGE_MODEL,
            messages=[
                {"role": "system", "content": _JUDGE_SYSTEM},
                {"role": "user", "content": user},
            ],
            temperature=0.0,
            response_format={"type": "json_object"},
            max_tokens=200,
        )
        data = json.loads(resp.choices[0].message.content)
        return {
            "accuracy": float(data.get("accuracy", 0.0)),
            "hallucinated": bool(data.get("hallucinated", False)),
            "relevance": float(data.get("relevance", 1)),
            "reason": str(data.get("reason", ""))[:300],
        }
    except Exception as e:  # noqa: BLE001
        logger.warning("judge failed: %s", e)
        return {"accuracy": None, "hallucinated": None, "relevance": None, "reason": f"judge-error: {e}"}


def mean(xs: list[float | None]) -> float | None:
    vals = [x for x in xs if x is not None]
    return round(sum(vals) / len(vals), 4) if vals else None
