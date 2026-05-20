from sqlalchemy import text

from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_auth_context, get_current_user, require_admin
from app.models.user import User
from app.schemas.rag import (
    DocumentIngestRequest,
    DocumentIngestResponse,
    SearchRequest,
    SearchResult,
)
from app.services import rag_service, university_service
def _extract_pdf_with_layout(content_bytes: bytes) -> str:
    """Run Azure DI prebuilt-layout and return prose + table rows linearized
    as one-line-per-row, so each table row's label stays attached to its
    content in the same chunk."""
    from azure.ai.documentintelligence import DocumentIntelligenceClient
    from azure.core.credentials import AzureKeyCredential
    from app.config import settings

    if not settings.AZURE_DOC_INTEL_ENDPOINT or not settings.AZURE_DOC_INTEL_KEY:
        raise RuntimeError("Azure Document Intelligence credentials are not configured.")

    client = DocumentIntelligenceClient(
        endpoint=settings.AZURE_DOC_INTEL_ENDPOINT,
        credential=AzureKeyCredential(settings.AZURE_DOC_INTEL_KEY),
    )
    poller = client.begin_analyze_document(
        model_id="prebuilt-layout",
        body=content_bytes,
        content_type="application/pdf",
    )
    result = poller.result()

    # Collect text spans that belong to table cells so we don't double-emit them
    # as ordinary paragraphs.
    cell_spans: set[tuple[int, int]] = set()
    for table in result.tables or []:
        for cell in table.cells or []:
            for span in cell.spans or []:
                cell_spans.add((span.offset, span.offset + span.length))

    def _in_table(p) -> bool:
        for span in p.spans or []:
            if (span.offset, span.offset + span.length) in cell_spans:
                return True
        return False

    parts: list[str] = []

    # 1) Non-table prose.
    for p in result.paragraphs or []:
        if p.content and not _in_table(p):
            parts.append(p.content.strip())

    # 2) Tables — header-aware row serialization. We turn each data row into a
    #    natural-language sentence using the column header labels, so the row
    #    label (e.g. "Week 4") stays tightly bound to its row content (e.g.
    #    "First Assessment") within a single chunk. Pipe-separated output
    #    would let retrieval split them across chunks and confuse the LLM.
    for table in result.tables or []:
        rows: dict[int, dict[int, dict]] = {}
        for cell in table.cells or []:
            rows.setdefault(cell.row_index, {})[cell.column_index] = {
                "content": (cell.content or "").strip(),
                "kind": getattr(cell, "kind", "content") or "content",
            }
        if not rows:
            continue

        # Use row 0 as the header row when its cells look like headers.
        header_row_idx = min(rows)
        header_cells = rows[header_row_idx]
        is_header_row = any(
            c["kind"] == "columnHeader" for c in header_cells.values()
        ) or header_row_idx == 0
        headers: dict[int, str] = {}
        if is_header_row:
            headers = {c_idx: c["content"] for c_idx, c in header_cells.items()}

        for r_idx in sorted(rows):
            if r_idx == header_row_idx and is_header_row:
                continue
            cols = rows[r_idx]
            sorted_cols = sorted(cols)
            if not sorted_cols:
                continue

            # First column is treated as the row label ("Week 4", "Jan 1",
            # employee_id, etc.) regardless of header.
            row_label = cols[sorted_cols[0]]["content"]
            pairs: list[str] = []
            for c_idx in sorted_cols[1:]:
                content = cols[c_idx]["content"]
                if not content:
                    continue
                header = headers.get(c_idx, "").strip()
                pairs.append(f"{header}={content}" if header else content)

            if row_label and pairs:
                line = f"{row_label}: " + ", ".join(pairs)
            elif row_label:
                line = row_label
            else:
                line = ", ".join(pairs)

            if line.strip():
                parts.append(line)

    return "\n\n".join(parts)

router = APIRouter(prefix="/api/rag", tags=["RAG"])

@router.post(
    "/ingest",
    response_model=DocumentIngestResponse,
    dependencies=[Depends(require_admin)],
)
async def ingest_document(
    data: DocumentIngestRequest, db: AsyncSession = Depends(get_db)
):
    chunks = await rag_service.ingest_document(
        db,
        data.content,
        data.source,
        data.metadata,
        target_roles=getattr(data, "target_roles", None),
        faculty_id=getattr(data, "faculty_id", None),
        department_id=getattr(data, "department_id", None),
        target_year=getattr(data, "target_year", None),
    )
    return DocumentIngestResponse(chunks_created=chunks, source=data.source)

@router.post(
    "/ingest/file",
    response_model=DocumentIngestResponse,
    dependencies=[Depends(require_admin)],
)
async def ingest_file(
    file: UploadFile = File(...),
    source: str = Form(None),
    target_roles: str | None = Form(None),
    faculty_id: int | None = Form(None),
    department_id: int | None = Form(None),
    target_year: int | None = Form(None),
    db: AsyncSession = Depends(get_db),
):
    content_bytes = await file.read()
    if not content_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if file.filename and file.filename.endswith(".pdf"):
        # Always use Azure DI prebuilt-layout when configured — it handles
        # prose AND preserves table structure, so we don't need the admin
        # to classify the document. Falls back to pypdf only if Azure isn't
        # configured.
        from app.config import settings
        if settings.AZURE_DOC_INTEL_ENDPOINT and settings.AZURE_DOC_INTEL_KEY:
            try:
                text = _extract_pdf_with_layout(content_bytes)
            except Exception as e:
                raise HTTPException(
                    status_code=400,
                    detail=f"Azure layout extraction failed: {e}",
                )
        else:
            from pypdf import PdfReader
            from io import BytesIO
            try:
                reader = PdfReader(BytesIO(content_bytes))
                text = "\n\n".join(page.extract_text() or "" for page in reader.pages)
            except Exception:
                raise HTTPException(
                    status_code=400,
                    detail="Failed to parse PDF. The file may be corrupted or password-protected.",
                )
    else:
        try:
            text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(
                status_code=400,
                detail="File is not valid UTF-8 text. For binary files, use PDF format.",
            )

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No text content could be extracted from the file.",
        )

    doc_source = source or file.filename or "uploaded_file"
    roles_list = (
        [r.strip() for r in target_roles.split(",") if r.strip()]
        if target_roles
        else None
    )
    chunks = await rag_service.ingest_document(
        db,
        text,
        doc_source,
        target_roles=roles_list,
        faculty_id=faculty_id,
        department_id=department_id,
        target_year=target_year,
    )
    return DocumentIngestResponse(chunks_created=chunks, source=doc_source)


@router.post("/search", response_model=list[SearchResult])
async def search(
    data: SearchRequest,
    user: User = Depends(get_current_user),
    ctx=Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    scope = await university_service.build_announcement_scope_for_user(
        db, user, ctx.active_role
    )
    return await rag_service.similarity_search(db, data.query, scope, data.top_k)

@router.delete("/documents/{source}", dependencies=[Depends(require_admin)])
async def delete_document(source: str, db: AsyncSession = Depends(get_db)):
    count = await rag_service.delete_by_source(db, source)
    return {"message": f"Deleted {count} chunks from '{source}'"}


@router.get("/documents", dependencies=[Depends(require_admin)])
async def list_documents(db: AsyncSession = Depends(get_db)):
    result = await db.execute(text("""
        SELECT source_document AS source,
               COUNT(*) AS chunks,
               MIN(created_at) AS uploaded_at
        FROM rag_embeddings
        GROUP BY source_document
        ORDER BY uploaded_at DESC
    """))
    return [
        {"source": r[0], "chunks": r[1], "uploaded_at": str(r[2])}
        for r in result.fetchall()
    ]



