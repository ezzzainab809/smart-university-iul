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


async def ingest_document(
    db: AsyncSession, content: str, source: str, metadata: dict | None = None
) -> int:
    chunks = chunk_text(content)
    for i, chunk in enumerate(chunks):
        embedding = await generate_embedding(chunk)
        record = RagEmbedding(
            content=chunk,
            embedding=embedding,
            source_document=source,
            chunk_index=i,
            metadata_=metadata or {},
        )
        db.add(record)

    await db.commit()
    return len(chunks)


async def similarity_search(
    db: AsyncSession, query: str, top_k: int = settings.RAG_TOP_K
) -> list[dict]:
    query_embedding = await generate_embedding(query)

    result = await db.execute(
        text(
            """
            SELECT content, source_document, metadata,
                   1 - (embedding <=> CAST(:embedding AS vector)) AS score
            FROM rag_embeddings
            ORDER BY embedding <=> CAST(:embedding AS vector)
            LIMIT :top_k
            """
        ),
        {"embedding": str(query_embedding), "top_k": top_k},
    )

    rows = result.fetchall()
    return [
        {
            "content": row[0],
            "source": row[1],
            "metadata": row[2] or {},
            "score": float(row[3]),
        }
        for row in rows
    ]


async def delete_by_source(db: AsyncSession, source: str) -> int:
    result = await db.execute(
        text("DELETE FROM rag_embeddings WHERE source_document = :source"),
        {"source": source},
    )
    await db.commit()
    return result.rowcount
