"""Manifest for the RAG knowledge-base corpus.

Every Markdown file under ``app/seed/rag_docs/`` is a single knowledge-base
document. Its ``source`` id is the file stem. Documents are PUBLIC (visible to
every role) unless listed in ``STAFF_SCOPES`` below, which restricts a document
to specific roles — the Permission Firewall in action: a student who searches
for staff-only content retrieves nothing, because the chunks are role-gated at
the database query, not by asking the model nicely.

Scope fields map to ``rag_embeddings`` columns:
  - target_roles:  empty = all roles; else only the listed roles
  - faculty_id:    None  = all faculties; else only that faculty's members
  - department_id: None  = all departments; else only that department
  - target_year:   None  = all years; else only that academic year
"""
from pathlib import Path

RAG_DOCS_DIR = Path(__file__).parent / "rag_docs"

# Role-scoped documents. Keyed by source id (file stem). Anything not listed
# here is public. Roles must be valid UserRole values:
# student | professor | department_head | dean | admin.
STAFF_SCOPES: dict[str, dict] = {
    "professor-handbook": {"target_roles": ["professor"]},
    "grade-submission-and-appeals": {
        "target_roles": ["professor", "department_head", "dean"]
    },
    "exam-invigilation-and-proctoring": {
        "target_roles": ["professor", "department_head"]
    },
    "academic-advising-procedures": {
        "target_roles": ["professor", "department_head"]
    },
    "department-head-handbook": {"target_roles": ["department_head"]},
    "dean-handbook": {"target_roles": ["dean"]},
    "registrar-and-administration": {"target_roles": ["admin"]},
}


def iter_documents():
    """Yield (path, source, scope_kwargs) for every document in the corpus.

    scope_kwargs is a dict of {target_roles?, faculty_id?, department_id?,
    target_year?} suitable for splatting into rag_service.ingest_document.
    """
    for path in sorted(RAG_DOCS_DIR.rglob("*.md")):
        source = path.stem
        scope = STAFF_SCOPES.get(source, {})
        yield path, source, scope
