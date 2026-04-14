from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import Column, Index, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class RagEmbedding(Base):
    __tablename__ = "rag_embeddings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    content: Mapped[str] = mapped_column(Text)
    embedding = Column(Vector(1536))
    source_document: Mapped[str] = mapped_column(String(500), index=True)
    chunk_index: Mapped[int] = mapped_column()
    metadata_ = Column("metadata", JSONB, default={})
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        Index(
            "ix_rag_embeddings_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_with={"m": 16, "ef_construction": 64},
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )
