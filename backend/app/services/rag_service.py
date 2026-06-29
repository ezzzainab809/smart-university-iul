from sqlalchemy import and_, or_

from app.services.university_service import AnnouncementScope


import hashlib
import logging

import tiktoken
from openai import AsyncOpenAI, APIError
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.exceptions import BadRequestError
from app.core.redis import cache_get, cache_set
from app.models.embedding import RagEmbedding
from app.services import content_guard

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
tokenizer = tiktoken.get_encoding("cl100k_base")


def chunk_text(
    content: str,
    chunk_size: int = settings.RAG_CHUNK_SIZE,
    overlap: int = settings.RAG_CHUNK_OVERLAP,
) -> list[str]:
    paragraphs = content.split("\n\n")
    chunks = []
    current_chunk = ""
    current_tokens = 0

    for paragraph in paragraphs:
        paragraph = paragraph.strip()
        if not paragraph:
            continue

        para_tokens = len(tokenizer.encode(paragraph))

        if current_tokens + para_tokens > chunk_size and current_chunk:
            chunks.append(current_chunk.strip())
            # Keep overlap: take last portion of current chunk
            overlap_text = ""
            overlap_tokens = 0
            for word in reversed(current_chunk.split()):
                word_tokens = len(tokenizer.encode(word))
                if overlap_tokens + word_tokens > overlap:
                    break
                overlap_text = word + " " + overlap_text
                overlap_tokens += word_tokens
            current_chunk = overlap_text + paragraph
            current_tokens = overlap_tokens + para_tokens
        else:
            current_chunk = current_chunk + "\n\n" + paragraph if current_chunk else paragraph
            current_tokens += para_tokens

    if current_chunk.strip():
        chunks.append(current_chunk.strip())

    return chunks


async def generate_embedding(text: str) -> list[float]:
    cache_key = f"emb:{hashlib.md5(text.encode()).hexdigest()}"
    cached = await cache_get(cache_key)
    if cached:
        return cached

    try:
        response = await client.embeddings.create(
            model=settings.OPENAI_EMBEDDING_MODEL,
            input=text,
        )
    except APIError as e:
        logger.error("OpenAI embedding API error: %s", e)
        raise BadRequestError(detail="Embedding service is temporarily unavailable. Please try again later.")
    embedding = response.data[0].embedding
    await cache_set(cache_key, embedding, ttl=3600)
    return embedding

def _extract_doc_title(content: str, source: str) -> str:
    """Return a short identifier for the document, prepended to every chunk so
    each chunk is self-identifying. Without this, a chunk like "Week 14: End
    of Semester ... Jan 10" carries no clue WHICH semester it belongs to, and
    the LLM can extrapolate dates across academic years."""
    for line in (content or "").splitlines():
        line = line.strip()
        # Skip empty lines and trivial header noise.
        if not line or len(line) < 8:
            continue
        # Take the first substantive line as the title (capped to a reasonable length).
        return line[:200]
    # Fallback to the filename.
    return source


async def ingest_document(
    db: AsyncSession,
    content: str,
    source: str,
    metadata: dict | None = None,
    *,
    target_roles: list[str] | None = None,
    faculty_id: int | None = None,
    department_id: int | None = None,
    target_year: int | None = None,
) -> int:
    chunks = chunk_text(content)
    title = _extract_doc_title(content, source)
    for i, chunk in enumerate(chunks):
        # Prefix every chunk with the document title so the chunk carries its
        # own context (semester / academic year / document type).
        chunk_with_context = f"[Document: {title}]\n\n{chunk}"
        embedding = await generate_embedding(chunk_with_context)
        record = RagEmbedding(
            content=chunk_with_context,
            embedding=embedding,
            source_document=source,
            chunk_index=i,
            metadata_=metadata or {},
            target_roles=target_roles or [],
            faculty_id=faculty_id,
            department_id=department_id,
            target_year=target_year,
        )
        db.add(record)

    await db.commit()
    return len(chunks)


def _rag_visibility_filter(scope: AnnouncementScope) -> str:
    """Build a SQL WHERE fragment restricting RAG chunks to those the caller
    is allowed to see. Returns an empty string for admins."""
    if scope.is_admin:
        return ""

    role_clause = (
        "(cardinality(target_roles) = 0 OR target_roles @> ARRAY[:caller_role]::userrole[])"
    )

    if scope.faculty_ids:
        faculty_clause = "(faculty_id IS NULL OR faculty_id = ANY(:faculty_ids))"
    else:
        faculty_clause = "faculty_id IS NULL"

    if scope.department_ids:
        dept_clause = "(department_id IS NULL OR department_id = ANY(:department_ids))"
    else:
        dept_clause = "department_id IS NULL"

    if scope.year is not None:
        year_clause = "(target_year IS NULL OR target_year = :target_year)"
    else:
        year_clause = "target_year IS NULL"

    return f" AND {role_clause} AND {faculty_clause} AND {dept_clause} AND {year_clause}"

async def similarity_search(
    db: AsyncSession,
    query: str,
    scope: AnnouncementScope,
    top_k: int = settings.RAG_TOP_K,
) -> list[dict]:
    query_embedding = await generate_embedding(query)

    where = _rag_visibility_filter(scope)
    params: dict = {"embedding": str(query_embedding), "top_k": top_k}
    if not scope.is_admin:
        params["caller_role"] = scope.role
        if scope.faculty_ids:
            params["faculty_ids"] = scope.faculty_ids
        if scope.department_ids:
            params["department_ids"] = scope.department_ids
        if scope.year is not None:
            params["target_year"] = scope.year

    result = await db.execute(
        text(
            f"""
            SELECT content, source_document, metadata,
                   1 - (embedding <=> CAST(:embedding AS vector)) AS score
            FROM rag_embeddings
            WHERE TRUE{where}
            ORDER BY embedding <=> CAST(:embedding AS vector)
            LIMIT :top_k
            """
        ),
        params,
    )

    rows = result.fetchall()
    results = [
        {
            "content": row[0],
            "source": row[1],
            "metadata": row[2] or {},
            "score": float(row[3]),
        }
        for row in rows
    ]
    # Content guard (CVTS): score each chunk's trust tier and drop untrusted /
    # poisoned chunks before they ever reach the model.
    return content_guard.apply_cvts(results)

    # CVTS (#3): drop poisoned / untrusted chunks before they reach generation.
    from app.services.content_guard import apply_cvts

    kept, _dropped = apply_cvts(results, settings.RAG_MIN_TRUST_TIER)
    return kept



async def delete_by_source(db: AsyncSession, source: str) -> int:
    result = await db.execute(
        text("DELETE FROM rag_embeddings WHERE source_document = :source"),
        {"source": source},
    )
    await db.commit()
    return result.rowcount
