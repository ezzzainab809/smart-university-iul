"""Seed the RAG knowledge base from the Markdown corpus under rag_docs/.

Reads every document listed by ``rag_manifest.iter_documents``, deletes any
existing chunks for that source (so re-runs are idempotent, not duplicated),
then ingests it through the real pipeline (chunk -> embed -> store) with its
access scope. Embeddings call the OpenAI embedding API, so OPENAI_API_KEY must
be set; the cost is small (text-embedding-3-small over a few hundred chunks).

Run:  python -m app.seed.seed_rag        (PYTHONPATH=. on the backend dir)
"""
import asyncio

from sqlalchemy import text

from app.database import async_session
from app.seed.rag_manifest import iter_documents
from app.services import rag_service


async def seed_rag() -> None:
    documents = list(iter_documents())
    if not documents:
        print("No documents found under rag_docs/. Nothing to ingest.")
        return

    total_chunks = 0
    async with async_session() as db:
        for path, source, scope in documents:
            content = path.read_text(encoding="utf-8")

            # Idempotent: drop any prior chunks for this source first.
            await db.execute(
                text("DELETE FROM rag_embeddings WHERE source_document = :s"),
                {"s": source},
            )
            await db.commit()

            chunks = await rag_service.ingest_document(
                db,
                content,
                source,
                metadata={"path": str(path.relative_to(path.parents[2]))},
                **scope,
            )
            total_chunks += chunks
            roles = scope.get("target_roles") or ["(public)"]
            print(f"  {source:38s} {chunks:3d} chunks  roles={roles}")

    print(f"\nIngested {len(documents)} documents, {total_chunks} chunks total.")


if __name__ == "__main__":
    asyncio.run(seed_rag())
