"""HCF Layer 3 — Intent- & Role-Aware Routing (Enhancement #1, the headline).

Hybrid Context Fusion replaces the standard RAG pipeline (retrieve -> LLM ->
answer) with three layers:

* **Layer 1 — Semantic Retrieval:** document chunks from pgvector (``rag_service``).
* **Layer 2 — Structured Data Injection:** the user's *live* academic data,
  pulled through the tool-calling executor (``function_executor``).
* **Layer 3 — Routing (this module):** an explicit, inspectable classifier that
  decides *who* is asking and *what kind* of query it is, then activates only the
  relevant layers, the relevant tool subset, and the correct data scope — before
  the expensive LLM call runs.

Layers 1 and 2 already existed (the agent realizes them dynamically). Layer 3 is
the genuinely new contribution: the architecture is *designed, named, and
evaluable*. Concretely, routing (a) cuts the ~30-tool payload the student/public
agent used to send on every turn down to a handful, lowering latency and
wrong-tool calls; (b) keeps professor/dean/HoD tools out of a student's reach as
a soft scope gate (a preview of the Permission Firewall, #3); and (c) emits a
machine-readable decision so HCF-vs-plain-RAG can be measured (#10).

The classifier is intentionally a two-tier *hybrid* so it is both fast and fully
explainable in the report:

  Tier 1 — lexical rules: weighted keyword/regex patterns. Instant, no network.
  Tier 2 — embedding nearest-centroid: when lexical is inconclusive, embed the
           query and compare against per-intent prototype centroids (cosine).

If the winning confidence is below a floor, the router widens to the full
in-scope toolset rather than risk a wrong narrow subset.
"""

from __future__ import annotations

import logging
import math
import re
from dataclasses import dataclass, field
from enum import Enum

from app.agent_config import AGENT_TOOLS
from app.config import settings

logger = logging.getLogger(__name__)


# --------------------------------------------------------------------------- #
# Intent taxonomy (scoped to the student / public assistant universe)
# --------------------------------------------------------------------------- #
class Intent(str, Enum):
    PERSONAL_ACADEMIC = "personal_academic"   # the user's own records & status
    PLANNING = "planning"                     # eligibility / graduation / what to take
    ACTION = "action"                         # register / drop (write tools)
    COURSE_CATALOG = "course_catalog"         # course / department / exam lookups
    POLICY_PROCEDURE = "policy_procedure"     # how-to / rules / deadlines (RAG)
    CAMPUS_NAVIGATION = "campus_navigation"   # where is X
    SMALLTALK = "smalltalk"                   # greetings / thanks / identity
    GENERAL = "general"                       # fallback: full in-scope toolset


# Tool names a student/public user may ever touch. Professor/dean/HoD tools are
# deliberately excluded here — those are served by role_agent_service, and
# keeping them out is part of Layer-3's scope enforcement.
_PERSONAL_TOOLS = {
    "get_student_profile",
    "get_student_gpa",
    "get_degree_progress",
    "get_student_schedule",
    "get_enrolled_courses",
    "get_financial_summary",
    "get_upcoming_exams",
    "check_prerequisites",
    "get_available_courses",
    "get_graduation_path",
    "get_competency_profile",
    "get_at_risk_assessment",
}
_ACTION_TOOLS = {"register_for_course", "drop_course"}
_PUBLIC_TOOLS = {
    "search_courses",
    "get_course_details",
    "get_department_info",
    "get_campus_locations",
    "get_announcements",
    "get_exam_schedule",
    "search_faq",
    "search_knowledge_base",
}
# Tools that read or write the authenticated user's own data — stripped when the
# request is unauthenticated (scope = public).
_SELF_SCOPED = _PERSONAL_TOOLS | _ACTION_TOOLS

_IN_SCOPE = _PERSONAL_TOOLS | _ACTION_TOOLS | _PUBLIC_TOOLS

INTENT_TOOLSETS: dict[Intent, set[str]] = {
    Intent.PERSONAL_ACADEMIC: {
        "get_student_profile", "get_student_gpa", "get_degree_progress",
        "get_student_schedule", "get_enrolled_courses", "get_financial_summary",
        "get_upcoming_exams", "check_prerequisites",
        "get_available_courses", "get_graduation_path",
        "get_competency_profile", "get_at_risk_assessment",
        # Retrieval kept as a universal fallback: a policy-ish question that
        # gets misrouted here (e.g. "does a W hurt my GPA?") can still be
        # answered from the knowledge base instead of stranding the agent.
        "search_faq", "search_knowledge_base",
    },
    Intent.PLANNING: {
        "get_available_courses", "get_graduation_path", "get_degree_progress",
        "check_prerequisites", "search_courses", "get_course_details",
        "get_competency_profile", "get_at_risk_assessment",
        "search_faq", "search_knowledge_base",  # retrieval fallback (see above)
    },
    Intent.ACTION: {
        "register_for_course", "drop_course", "check_prerequisites",
        "get_available_courses", "get_enrolled_courses", "get_course_details",
    },
    Intent.COURSE_CATALOG: {
        "search_courses", "get_course_details", "get_department_info",
        "get_announcements", "get_exam_schedule",
    },
    Intent.POLICY_PROCEDURE: {"search_faq", "search_knowledge_base"},
    Intent.CAMPUS_NAVIGATION: {"get_campus_locations"},
    Intent.SMALLTALK: set(),
    Intent.GENERAL: set(_IN_SCOPE),
}

# Human-readable nudge appended to the system prompt per intent.
_INTENT_HINTS: dict[Intent, str] = {
    Intent.PERSONAL_ACADEMIC: "the user's own academic records/status — call the personal student tools; never guess.",
    Intent.PLANNING: "course planning / eligibility / graduation timing — prefer the curriculum-graph tools get_available_courses and get_graduation_path.",
    Intent.ACTION: "a request to change enrollment — confirm with the user before calling register_for_course or drop_course.",
    Intent.COURSE_CATALOG: "a catalog lookup — use the course/department/exam lookup tools, not personal tools.",
    Intent.POLICY_PROCEDURE: "a policy/procedure/deadline question — use search_faq first, then search_knowledge_base; stay strictly within retrieved text.",
    Intent.CAMPUS_NAVIGATION: "a location question — call get_campus_locations; never invent a room number.",
    Intent.SMALLTALK: "social/greeting — answer briefly and naturally; no tool call needed.",
    Intent.GENERAL: "intent is ambiguous — you have the full toolset; pick the most appropriate tool for the actual question.",
}


# --------------------------------------------------------------------------- #
# Tier 1 — lexical rules
# --------------------------------------------------------------------------- #
# Each pattern is a (regex, weight). Higher weight = stronger signal. English +
# a few common Arabic keywords (the assistant is bilingual).
_LEXICAL: dict[Intent, list[tuple[str, float]]] = {
    Intent.ACTION: [
        (r"\b(register|enroll|sign\s*up|add)\s+(me\s+)?(for|in|to)\b", 2.0),
        (r"\b(drop|withdraw|unenroll|remove)\b.*\b(course|class|cce|cs|math)\b", 1.6),
        (r"\b(register|enroll|drop|withdraw)\b", 1.0),
        (r"سجل|تسجيل|انسحاب|احذف", 1.6),
    ],
    Intent.PLANNING: [
        (r"\bcan\s+i\s+take\b", 1.8),
        (r"\bwhat\s+(courses?|classes)?\s*can\s+i\s+(take|register)\b", 2.0),
        (r"\b(eligible|available)\s+(courses|classes)\b", 1.8),
        (r"\bwhen\s+(will|can|do)\s+i\s+graduat", 2.0),
        (r"\b(graduat\w*|finish)\b.*\b(path|plan|when|how\s+long|semesters?)\b", 1.6),
        (r"\bwhat\s+should\s+i\s+(take|register|focus|specializ\w*)\b", 1.6),
        (r"\b(specializ\w*|specialis\w*)\b", 1.8),
        (r"\bwhich\s+(track|specialization|field|area)\b", 1.8),
        (r"\b(best[\s-]?fit|career\s+(path|fit|align))\b", 1.4),
        (r"\b(remaining|left)\s+(courses|credits|semesters)\b", 1.4),
        (r"\bnext\s+semester\b.*\b(take|courses?|register)\b", 1.2),
        (r"معدل\s*التخرج|متى\s*اتخرج|شو\s*بقدر\s*اخذ", 1.6),
    ],
    Intent.PERSONAL_ACADEMIC: [
        (r"\bmy\s+(gpa|grade|grades|schedule|courses|exams?|balance|tuition|progress|profile|transcript|strengths?|weakness\w*|skills?|competenc\w*)\b", 2.0),
        (r"\bwhat('?s| is)\s+my\b", 1.6),
        (r"\bam\s+i\s+(enrolled|registered|on\s+probation)\b", 1.4),
        (r"\b(am\s+i|i'?m)\s+(at\s+risk|on\s+track|failing|doing)\b", 2.0),
        (r"\bat\s+risk\b", 1.6),
        (r"\bon\s+track\b", 1.4),
        (r"\bhow\s+am\s+i\s+doing\b", 1.6),
        (r"\bwhat\s+am\s+i\s+good\s+at\b", 2.0),
        (r"\bgood\s+at\b", 1.2),
        (r"\bhave\s+i\s+(taken|completed|passed|done)\b", 1.4),
        (r"\b(do|did)\s+i\s+(pass|fail)\b", 1.2),
        (r"معدلي|جدولي|علاماتي|رصيدي|موادي|نقاط\s*قوتي", 1.8),
    ],
    Intent.CAMPUS_NAVIGATION: [
        (r"\bwhere('?s| is| are)\b", 1.8),
        (r"\bhow\s+do\s+i\s+(get|find)\s+to\b", 1.6),
        (r"\b(location|building|room|floor|office|lab|library|cafeteria)\b.*\bwhere\b", 1.4),
        (r"\bwhich\s+(building|room|floor)\b", 1.4),
        (r"وين|اين|فين", 1.6),
    ],
    Intent.COURSE_CATALOG: [
        (r"\b(prerequisi\w+|prereq)\b", 1.4),
        (r"\b(tell\s+me\s+about|what\s+is|describe)\b.*\b(course|department|major|cce|cs\d)\b", 1.4),
        (r"\bhow\s+many\s+credits\b.*\b(is|for|does)\b", 1.2),
        (r"\b(search|find|list)\b.*\b(courses?|classes|departments?)\b", 1.4),
        (r"\bwho\s+teaches\b", 1.2),
        (r"\bwhen\s+(is|are)\b.*\bexams?\b", 1.0),
    ],
    Intent.POLICY_PROCEDURE: [
        # "add/drop period|deadline" and "withdrawal deadline" are POLICY questions,
        # not enrollment ACTIONs — disambiguate the word "drop" decisively so a
        # question *about* the add/drop window doesn't route to register/drop tools.
        (r"\badd\s*/?\s*drop\b.*\b(period|deadline|date|window|policy|rule)\b", 2.2),
        (r"\b(when\s+is|what\s+is|when\s+does)\b.*\badd\s*/?\s*drop\b", 2.2),
        (r"\bwithdraw\w*\s+(period|deadline|date|window|policy)\b", 2.0),
        (r"\bhow\s+do\s+i\b", 1.4),
        (r"\b(policy|procedure|deadline|rule|regulation|requirement)\b", 1.4),
        (r"\bwhat\s+happens\s+if\b", 1.4),
        (r"\b(can|do)\s+i\s+(have\s+to|need\s+to)\b", 1.0),
        (r"\b(refund|probation|dismissal|appeal|scholarship|wifi|transcript\s+request)\b", 1.2),
        (r"\b(when\s+is|when\s+does)\b.*\b(semester|registration|add/?drop|finals?|holiday)\b", 1.4),
        (r"كيف|اجراءات|سياسة|موعد\s*نهائي", 1.2),
    ],
    Intent.SMALLTALK: [
        (r"^\s*(hi|hey|hello|salam|سلام|مرحبا|yo|good\s+(morning|evening|afternoon))\b", 2.0),
        (r"\b(thank|thanks|thx|shukran|شكرا)\b", 1.6),
        (r"\b(who\s+are\s+you|what\s+can\s+you\s+do|your\s+name)\b", 1.6),
        (r"^\s*(ok|okay|cool|nice|great)\s*$", 1.4),
    ],
}


def _lexical_scores(message: str) -> dict[Intent, float]:
    text = message.lower().strip()
    scores: dict[Intent, float] = {}
    for intent, patterns in _LEXICAL.items():
        total = 0.0
        for pattern, weight in patterns:
            if re.search(pattern, text):
                total += weight
        if total:
            scores[intent] = total
    return scores


# --------------------------------------------------------------------------- #
# Tier 2 — embedding nearest-centroid
# --------------------------------------------------------------------------- #
# Prototype queries define each intent's centroid. They also double as the
# labeled set used to evaluate the classifier (confusion matrix in the report).
_PROTOTYPES: dict[Intent, list[str]] = {
    Intent.PERSONAL_ACADEMIC: [
        "what's my GPA", "show my current schedule", "what courses am I enrolled in",
        "how many credits have I completed", "what's my tuition balance",
        "when is my next exam", "what grade did I get in CCE200",
    ],
    Intent.PLANNING: [
        "what courses can I take next semester", "when will I graduate",
        "how many semesters do I have left", "what should I register for",
        "plan my path to graduation", "which courses am I eligible for now",
    ],
    Intent.ACTION: [
        "register me for CCE300", "I want to enroll in Machine Learning",
        "drop my Networks course", "withdraw me from CCE310",
        "sign me up for the database class",
    ],
    Intent.COURSE_CATALOG: [
        "what are the prerequisites for CCE400", "tell me about the CCE department",
        "how many credits is CCE200", "search for AI courses",
        "who teaches Operating Systems", "describe the Cybersecurity course",
    ],
    Intent.POLICY_PROCEDURE: [
        "how do I request a transcript", "what is the add drop deadline",
        "what happens if I fail a course", "how do I apply for a scholarship",
        "when does the semester end", "what's the academic probation policy",
        "how do I connect to campus wifi",
    ],
    Intent.CAMPUS_NAVIGATION: [
        "where is the registrar office", "which building is the library in",
        "where do I find the computer lab", "how do I get to the dean's office",
        "what floor is the cafeteria on",
    ],
    Intent.SMALLTALK: [
        "hello", "thanks for your help", "who are you", "what can you do", "good morning",
    ],
}

# Module-level cache of normalized centroid vectors, built lazily once.
_centroids: dict[Intent, list[float]] | None = None


def _normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec))
    return [v / norm for v in vec] if norm else vec


def _cosine(a: list[float], b: list[float]) -> float:
    # Both inputs are pre-normalized -> cosine is just the dot product.
    return sum(x * y for x, y in zip(a, b))


async def _ensure_centroids() -> dict[Intent, list[float]] | None:
    global _centroids
    if _centroids is not None:
        return _centroids
    try:
        from app.services.rag_service import generate_embedding

        centroids: dict[Intent, list[float]] = {}
        for intent, prompts in _PROTOTYPES.items():
            vecs = [await generate_embedding(p) for p in prompts]
            dim = len(vecs[0])
            mean = [sum(v[i] for v in vecs) / len(vecs) for i in range(dim)]
            centroids[intent] = _normalize(mean)
        _centroids = centroids
        logger.info("HCF router: built %d intent centroids", len(centroids))
    except Exception as e:  # embeddings unavailable -> lexical-only fallback
        logger.warning("HCF router: centroid build failed, lexical-only: %s", e)
        _centroids = None
    return _centroids


async def _embedding_scores(message: str) -> dict[Intent, float]:
    centroids = await _ensure_centroids()
    if not centroids:
        return {}
    from app.services.rag_service import generate_embedding

    qvec = _normalize(await generate_embedding(message))
    return {intent: _cosine(qvec, c) for intent, c in centroids.items()}


# --------------------------------------------------------------------------- #
# Routing decision
# --------------------------------------------------------------------------- #
@dataclass
class RoutingDecision:
    intent: Intent
    confidence: float
    method: str  # "lexical" | "embedding" | "fallback" | "disabled"
    authenticated: bool
    scope: str  # "self" | "public"
    layers: dict[str, bool]
    tool_names: list[str]
    routing_hint: str
    alternatives: list[tuple[str, float]] = field(default_factory=list)

    def tools(self) -> list[dict]:
        """Resolve ``tool_names`` to the AGENT_TOOLS schema dicts (preserve order)."""
        wanted = set(self.tool_names)
        return [t for t in AGENT_TOOLS if t["function"]["name"] in wanted]

    def summary(self) -> dict:
        """Compact, JSON-safe view for API responses / evaluation logging."""
        return {
            "intent": self.intent.value,
            "confidence": round(self.confidence, 3),
            "method": self.method,
            "scope": self.scope,
            "layers": self.layers,
            "tool_count": len(self.tool_names),
            "tools": self.tool_names,
            "alternatives": [
                {"intent": i, "score": round(s, 3)} for i, s in self.alternatives
            ],
        }


def _build_decision(
    intent: Intent,
    confidence: float,
    method: str,
    authenticated: bool,
    alternatives: list[tuple[str, float]],
) -> RoutingDecision:
    scope = "self" if authenticated else "public"
    tool_set = set(INTENT_TOOLSETS[intent])

    # Scope enforcement: an unauthenticated user gets no self-scoped tools.
    if not authenticated:
        tool_set -= _SELF_SCOPED

    tool_names = [t["function"]["name"] for t in AGENT_TOOLS if t["function"]["name"] in tool_set]
    _retrieval = {"search_faq", "search_knowledge_base"}
    layers = {
        "semantic_retrieval": bool(tool_set & _retrieval),
        "structured_data": bool(tool_set - _retrieval),  # any non-RAG tool
        "action": bool(tool_set & _ACTION_TOOLS),
        "routing": True,
    }
    hint = f"[HCF Layer-3] Detected intent: {intent.value} — {_INTENT_HINTS[intent]}"
    if not authenticated and INTENT_TOOLSETS[intent] & _SELF_SCOPED:
        hint += " The user is NOT authenticated; personal data is out of scope — ask them to log in or tap their RFID card."

    return RoutingDecision(
        intent=intent,
        confidence=confidence,
        method=method,
        authenticated=authenticated,
        scope=scope,
        layers=layers,
        tool_names=tool_names,
        routing_hint=hint,
        alternatives=alternatives,
    )


async def classify(message: str) -> tuple[Intent, float, str, list[tuple[str, float]]]:
    """Return ``(intent, confidence, method, alternatives)`` for a raw query."""
    lex = _lexical_scores(message)
    if lex:
        ranked = sorted(lex.items(), key=lambda kv: kv[1], reverse=True)
        best, best_score = ranked[0]
        second = ranked[1][1] if len(ranked) > 1 else 0.0
        # A clear lexical winner (strong, and not in a near-tie) is trusted.
        if best_score >= 1.6 and (best_score - second) >= 0.4:
            confidence = min(0.95, 0.55 + 0.13 * best_score)
            alts = [(i.value, s) for i, s in ranked[:3]]
            return best, confidence, "lexical", alts

    if settings.HCF_ROUTER_USE_EMBEDDINGS:
        emb = await _embedding_scores(message)
        if emb:
            ranked = sorted(emb.items(), key=lambda kv: kv[1], reverse=True)
            best, best_score = ranked[0]
            alts = [(i.value, s) for i, s in ranked[:3]]
            return best, float(best_score), "embedding", alts

    # Lexical-only weak signal, no embeddings: take the best lexical hit if any.
    if lex:
        ranked = sorted(lex.items(), key=lambda kv: kv[1], reverse=True)
        best, best_score = ranked[0]
        return best, min(0.6, 0.4 + 0.1 * best_score), "lexical", [(i.value, s) for i, s in ranked[:3]]

    return Intent.GENERAL, 0.0, "fallback", []


async def route(message: str, *, authenticated: bool) -> RoutingDecision:
    """Top-level entry: classify ``message`` and produce a full routing decision.

    When routing is disabled or confidence is below the floor, the decision
    widens to the full in-scope toolset (GENERAL) so a misclassification can
    never strand the agent without the tool it needs.
    """
    if not settings.HCF_ROUTER_ENABLED:
        return _build_decision(Intent.GENERAL, 1.0, "disabled", authenticated, [])

    intent, confidence, method, alternatives = await classify(message)

    if intent != Intent.SMALLTALK and confidence < settings.HCF_ROUTER_CONFIDENCE_FLOOR:
        decision = _build_decision(Intent.GENERAL, confidence, "fallback", authenticated, alternatives)
        logger.info(
            "HCF route: %r -> GENERAL (fallback, top=%s conf=%.2f) tools=%d",
            message[:60], intent.value, confidence, len(decision.tool_names),
        )
        return decision

    decision = _build_decision(intent, confidence, method, authenticated, alternatives)
    logger.info(
        "HCF route: %r -> %s (%s, conf=%.2f) scope=%s tools=%d",
        message[:60], intent.value, method, confidence, decision.scope, len(decision.tool_names),
    )
    return decision
