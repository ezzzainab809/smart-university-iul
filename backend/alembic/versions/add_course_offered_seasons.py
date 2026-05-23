"""replace courses.semester_offered with course_offered_seasons (many-to-many)

Revision ID: add_course_offered_seasons
Revises: backfill_course_sections
Create Date: 2026-05-22 14:00:00.000000

Step 2.5 of the registration feature. Drops the single-value
``courses.semester_offered`` column in favor of a many-to-many table
``course_offered_seasons`` keyed on (course_id, season). A course can now
be marked as offered in multiple seasons (e.g., both Fall and Spring).

Backfill: every row in ``courses`` with a non-null ``semester_offered`` is
converted to one row in the new table, then the column is dropped.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "add_course_offered_seasons"
down_revision: Union[str, None] = "backfill_course_sections"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    # ── 1. Create course_offered_seasons table ───────────────────────────────
    op.create_table(
        "course_offered_seasons",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("course_id", sa.Integer(), nullable=False),
        sa.Column(
            "season",
            postgresql.ENUM(name="semestertype", create_type=False),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["course_id"],
            ["courses.id"],
            name=op.f("fk_course_offered_seasons_course_id_courses"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_course_offered_seasons")),
        sa.UniqueConstraint(
            "course_id",
            "season",
            name="uq_course_offered_seasons_course_season",
        ),
    )
    op.create_index(
        op.f("ix_course_offered_seasons_course_id"),
        "course_offered_seasons",
        ["course_id"],
    )

    # ── 2. Backfill from courses.semester_offered ────────────────────────────
    op.execute(
        """
        INSERT INTO course_offered_seasons (course_id, season)
        SELECT id, semester_offered::semestertype
        FROM courses
        WHERE semester_offered IS NOT NULL
          AND semester_offered IN ('Fall', 'Spring', 'Summer', 'Winter')
        ON CONFLICT (course_id, season) DO NOTHING;
        """
    )

    # ── 3. Drop the old column ───────────────────────────────────────────────
    op.drop_column("courses", "semester_offered")


def downgrade() -> None:
    # Restore the column (as a SemesterType enum, matching the pre-2.5 state
    # established by add_faculty_roles_and_enums).
    op.add_column(
        "courses",
        sa.Column(
            "semester_offered",
            postgresql.ENUM(name="semestertype", create_type=False),
            nullable=True,
        ),
    )

    # Copy back the FIRST season per course (single-value column can't hold
    # multi-season — this is lossy, but matches the original schema).
    op.execute(
        """
        UPDATE courses c
        SET semester_offered = sub.season
        FROM (
            SELECT DISTINCT ON (course_id) course_id, season
            FROM course_offered_seasons
            ORDER BY course_id, id
        ) AS sub
        WHERE c.id = sub.course_id;
        """
    )

    op.drop_index(
        op.f("ix_course_offered_seasons_course_id"),
        table_name="course_offered_seasons",
    )
    op.drop_table("course_offered_seasons")
