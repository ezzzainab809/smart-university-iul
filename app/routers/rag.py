from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.rag import (
    DocumentIngestRequest,
    DocumentIngestResponse,
    SearchRequest,
    SearchResult,
)
from app.services import rag_service

router = APIRouter(
    prefix="/api/rag", tags=["RAG"], dependencies=[Depends(require_admin)]
)


@router.post("/ingest", response_model=DocumentIngestResponse)
async def ingest_document(
    data: DocumentIngestRequest, db: AsyncSession = Depends(get_db)
):
    chunks = await rag_service.ingest_document(
        db, data.content, data.source, data.metadata
    )
    return DocumentIngestResponse(chunks_created=chunks, source=data.source)


@router.post("/ingest/file", response_model=DocumentIngestResponse)
async def ingest_file(
    file: UploadFile = File(...),
    source: str = Form(None),
    db: AsyncSession = Depends(get_db),
):
    content_bytes = await file.read()
    if not content_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if file.filename and file.filename.endswith(".pdf"):
        from pypdf import PdfReader
        from io import BytesIO

        try:
            reader = PdfReader(BytesIO(content_bytes))
            text = "\n\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception:
            raise HTTPException(status_code=400, detail="Failed to parse PDF file. The file may be corrupted or password-protected.")
    else:
        try:
            text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(status_code=400, detail="File is not valid UTF-8 text. For binary files, use PDF format.")

    if not text.strip():
        raise HTTPException(status_code=400, detail="No text content could be extracted from the file.")

    doc_source = source or file.filename or "uploaded_file"
    chunks = await rag_service.ingest_document(db, text, doc_source)
    return DocumentIngestResponse(chunks_created=chunks, source=doc_source)


@router.post("/search", response_model=list[SearchResult])
async def search(data: SearchRequest, db: AsyncSession = Depends(get_db)):
    results = await rag_service.similarity_search(db, data.query, data.top_k)
    return results


@router.delete("/documents/{source}")
async def delete_document(source: str, db: AsyncSession = Depends(get_db)):
    count = await rag_service.delete_by_source(db, source)
    return {"message": f"Deleted {count} chunks from '{source}'"}
