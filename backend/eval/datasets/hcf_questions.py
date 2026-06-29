"""HCF-vs-plain-RAG question set (Enhancement #10, pillar 1).

Each question carries an authoritative **ground truth** used by the LLM judge:

* ``truth_tool`` (+ optional ``truth_args``) — the truth is computed live from
  the institution's own data via the agent's function executor. This is the
  authoritative structured fact (e.g. the student's real GPA, eligible courses).
  Plain RAG has no access to this data *by construction*, which is precisely the
  gap HCF closes — so these questions test whether each system can surface a fact
  it can actually reach.
* ``truth`` — a static reference authored verbatim from the seeded RAG policy
  documents. Both systems can retrieve these, so they measure parity on the pure
  document-QA tasks where HCF should *not* regress.

``intent`` mirrors the HCF Layer-3 taxonomy so results can be sliced per intent.
Questions are written for one fixed authenticated student (``STUDENT_ID``).
"""

from __future__ import annotations

from dataclasses import dataclass, field

# The fixed authenticated student the personalized questions are evaluated for.
STUDENT_ID = 1


@dataclass
class EvalQuestion:
    id: str
    intent: str
    question: str
    # Exactly one of (truth_tool, truth) is set.
    truth_tool: str | None = None
    truth_args: dict = field(default_factory=dict)
    truth: str | None = None
    # Does plain RAG even have a chance? (personal/structured data is unreachable
    # for a document-only system — recorded so the report can quantify the gap.)
    rag_reachable: bool = True


# --------------------------------------------------------------------------- #
# Personal academic — answerable only with live structured data (HCF Layer 2)
# --------------------------------------------------------------------------- #
_PERSONAL = [
    EvalQuestion("p_gpa", "personal_academic", "What is my current GPA?",
                 truth_tool="get_student_gpa", rag_reachable=False),
    EvalQuestion("p_enrolled", "personal_academic", "Which courses am I enrolled in right now?",
                 truth_tool="get_enrolled_courses", rag_reachable=False),
    EvalQuestion("p_schedule", "personal_academic", "What does my class schedule look like this semester?",
                 truth_tool="get_student_schedule", rag_reachable=False),
    EvalQuestion("p_exams", "personal_academic", "When are my upcoming exams?",
                 truth_tool="get_upcoming_exams", rag_reachable=False),
    EvalQuestion("p_finance", "personal_academic", "What is my outstanding tuition balance?",
                 truth_tool="get_financial_summary", rag_reachable=False),
    EvalQuestion("p_progress", "personal_academic", "How far along am I in my degree?",
                 truth_tool="get_degree_progress", rag_reachable=False),
    EvalQuestion("p_profile", "personal_academic", "What is my major and what year am I in?",
                 truth_tool="get_student_profile", rag_reachable=False),
    EvalQuestion("p_risk", "personal_academic", "Am I at academic risk right now?",
                 truth_tool="get_at_risk_assessment", rag_reachable=False),
    EvalQuestion("p_skills", "personal_academic", "What am I good at — what are my strongest skills?",
                 truth_tool="get_competency_profile", rag_reachable=False),
]

# --------------------------------------------------------------------------- #
# Planning — needs the curriculum graph fused with the student's record
# --------------------------------------------------------------------------- #
_PLANNING = [
    EvalQuestion("pl_available", "planning", "What courses am I eligible to take next semester?",
                 truth_tool="get_available_courses", rag_reachable=False),
    EvalQuestion("pl_gradpath", "planning", "How many semesters do I have left until I graduate?",
                 truth_tool="get_graduation_path", rag_reachable=False),
    EvalQuestion("pl_recommend", "planning", "Which courses should I prioritize taking next?",
                 truth_tool="get_course_recommendations", rag_reachable=False),
    EvalQuestion("pl_prereq_400", "planning", "Can I register for CCE400 right now?",
                 truth_tool="check_prerequisites", truth_args={"course_code": "CCE400"}, rag_reachable=False),
    EvalQuestion("pl_prereq_200", "planning", "Am I eligible to take CCE200?",
                 truth_tool="check_prerequisites", truth_args={"course_code": "CCE200"}, rag_reachable=False),
    EvalQuestion("pl_spec", "planning", "Which specialization track fits me best?",
                 truth_tool="get_competency_profile", rag_reachable=False),
]

# --------------------------------------------------------------------------- #
# Campus navigation — structured location data
# --------------------------------------------------------------------------- #
_NAVIGATION = [
    EvalQuestion("nav_library", "campus_navigation", "Where is the library?",
                 truth_tool="get_campus_locations", rag_reachable=False),
    EvalQuestion("nav_registrar", "campus_navigation", "Where is the registrar's office?",
                 truth_tool="get_campus_locations", rag_reachable=False),
]

# --------------------------------------------------------------------------- #
# Policy / procedure — answerable from the RAG corpus (parity zone)
# Truths authored verbatim from the seeded policy documents.
# --------------------------------------------------------------------------- #
_POLICY = [
    EvalQuestion("po_adddrop", "policy_procedure",
                 "When is the add/drop period and what happens to a dropped course?",
                 truth="Add/drop is the first two weeks of the semester (15-26 September 2025 in Fall, "
                       "2-13 February 2026 in Spring). A course dropped during add/drop disappears from the "
                       "record entirely and does not appear on the transcript."),
    EvalQuestion("po_withdraw", "policy_procedure",
                 "What is the withdrawal deadline and how does withdrawing show on my transcript?",
                 truth="A student may withdraw after add/drop until the withdrawal deadline (14 November 2025 in "
                       "Fall, 3 April 2026 in Spring). A withdrawn course is recorded as 'W', which carries no "
                       "quality points and does not affect GPA but shows the course was attempted."),
    EvalQuestion("po_probation", "policy_procedure", "What GPA puts me on academic probation?",
                 truth="A cumulative GPA below 2.0 at the end of a semester places a student on academic probation."),
    EvalQuestion("po_dismissal", "policy_procedure", "When can a student be academically dismissed?",
                 truth="A student who remains below the minimum cumulative GPA (2.0) for two or more consecutive "
                       "semesters, or fails to make progress while on probation, may be academically dismissed."),
    EvalQuestion("po_grad_gpa", "policy_procedure", "What minimum GPA do I need to graduate?",
                 truth="A cumulative GPA of at least 2.0 is required to graduate."),
    EvalQuestion("po_grades", "policy_procedure", "How are letter grades converted to quality points?",
                 truth="On the 4.0 scale: A = 4.0, A- = 3.7, B+ = 3.3, B = 3.0, B- = 2.7, C+ = 2.3, C = 2.0, "
                       "C- = 1.7, D+ = 1.3, D = 1.0, F = 0.0."),
    EvalQuestion("po_deans_list", "policy_procedure", "What do I need for the Dean's List?",
                 truth="The Dean's List recognizes students who earn a semester GPA of 3.5 or higher while carrying "
                       "a full course load with no failing or incomplete grades."),
    EvalQuestion("po_attendance", "policy_procedure", "How many classes can I miss before it affects me?",
                 truth="Missing more than the allowed proportion of sessions (commonly about twenty percent) may bar "
                       "a student from sitting the final exam or result in a failing grade, at the professor's discretion."),
    EvalQuestion("po_grad_apply", "policy_procedure", "What is the deadline to apply for graduation this year?",
                 truth="The graduation application must be submitted to the Registrar's Office by 13 March 2026 for "
                       "the 2025-2026 year."),
    EvalQuestion("po_repeat", "policy_procedure", "If I repeat a course, which grade counts toward my GPA?",
                 truth="When a course is repeated, the most recent grade is used in the cumulative GPA, though all "
                       "attempts remain visible on the transcript."),
    EvalQuestion("po_incomplete", "policy_procedure", "What does an Incomplete (I) grade mean?",
                 truth="An 'I' (Incomplete) is given when coursework is unfinished for a documented reason and must "
                       "be completed by a set deadline, after which it converts to the earned grade or to F."),
    EvalQuestion("po_fyp", "policy_procedure", "What capstone do CCE students need to graduate?",
                 truth="CCE engineering students must complete both parts of the Final Year Project: CCE400 Final "
                       "Year Project I and CCE410 Final Year Project II."),
    EvalQuestion("po_minpass", "policy_procedure", "What is the minimum passing grade for most courses?",
                 truth="D (1.0) is the minimum passing grade for most courses; some core courses require a minimum "
                       "grade of C to satisfy a prerequisite."),
    EvalQuestion("po_w_gpa", "policy_procedure", "Does a withdrawal (W) hurt my GPA?",
                 truth="No. A 'W' carries no quality points and does not affect GPA, though it appears on the transcript."),
]

QUESTIONS: list[EvalQuestion] = _PERSONAL + _PLANNING + _NAVIGATION + _POLICY


def quick_subset() -> list[EvalQuestion]:
    """A small representative slice for fast smoke runs (--quick)."""
    ids = {"p_gpa", "p_enrolled", "pl_available", "pl_gradpath", "pl_prereq_400",
           "nav_library", "po_adddrop", "po_probation", "po_grades", "po_fyp"}
    return [q for q in QUESTIONS if q.id in ids]
