"""HCF introspection endpoint (Enhancement #1, supports evaluation #10).

Exposes the Layer-3 router's decision *without* running the LLM, so the
intent classifier can be exercised directly — for building the HCF-vs-RAG
evaluation set, drawing the confusion matrix, and demo screenshots that show
"this query routed to intent X, activating layers Y".
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.dependencies import _AuthContext, get_auth_context
from app.services import hcf_router

router = APIRouter(prefix="/api/hcf", tags=["HCF"])


class ClassifyRequest(BaseModel):
    message: str = Field(..., min_length=1)
    # Defaults to None -> derive from the caller's active role (student = self).
    authenticated: bool | None = None


@router.post("/classify")
async def classify(
    body: ClassifyRequest,
    ctx: _AuthContext = Depends(get_auth_context),
):
    """Return the HCF Layer-3 routing decision for a query (no LLM call)."""
    authenticated = (
        body.authenticated
        if body.authenticated is not None
        else ctx.active_role == "student"
    )
    decision = await hcf_router.route(body.message, authenticated=authenticated)
    return decision.summary()
