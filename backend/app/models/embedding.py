from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import Column, Enum as SQLEnum, ForeignKey, Index, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.enums import UserRole


class RagEmbedding(Base):
    __tablename__ = "rag_embeddings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    content: Mapped[str] = mapped_column(Text)
    embedding = Column(Vector(1536))
    source_document: Mapped[str] = mapped_column(String(500), index=True)
    chunk_index: Mapped[int] = mapped_column()
    metadata_ = Column("metadata", JSONB, default={})
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    # Access control — same pattern as announcements.
    target_roles: Mapped[list[str]] = mapped_column(
        ARRAY(
            SQLEnum(
                UserRole,
                name="userrole",
                create_type=False,
                values_callable=lambda enum_cls: [e.value for e in enum_cls],
            )
        ),
        nullable=False,
        server_default="{}",
    )
    faculty_id: Mapped[int | None] = mapped_column(
        ForeignKey("faculties.id", ondelete="SET NULL"), nullable=True
    )
    department_id: Mapped[int | None] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True
    )
    target_year: Mapped[int | None] = mapped_column(Integer, nullable=True)

    __table_args__ = (
        Index(
            "ix_rag_embeddings_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_with={"m": 16, "ef_construction": 64},
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )
