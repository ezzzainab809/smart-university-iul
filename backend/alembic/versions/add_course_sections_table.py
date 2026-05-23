"""add course_sections table + backfill from existing courses

Revision ID: add_course_sections_table
Revises: add_semesters_table
Create Date: 2026-05-22 12:30:00.000000

Step 2 of the registration feature. Adds the ``course_sections`` table, which
represents an actual offering of a course in a specific semester (with its
own instructor, capacity, and enrollment count). Multiple sections of the
same course are now possible.

Backfill rule: for every existing course that has a ``semester_offered`` and
matches a row in ``semesters``, create one section labeled "A" using the
course's current instructor. ``enrolled_count`` is seeded from a COUNT over
``student_enrollments`` so it matches reality at migration time.

This migration does NOT yet:
- Drop ``courses.semester_offered`` or ``courses.instructor_id``
- Add ``section_id`` FKs to ``student_enrollments`` / ``schedules``
Those come in later steps.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "add_course_sections_table"
down_revision: Union[str, None] = "add_semesters_table"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    # ── 1. Create course_sections table ──────────────────────────────────────
    op.create_table(
        "course_sections",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("course_id", sa.Integer(), nullable=False),
        sa.Column("semester_id", sa.Integer(), nullable=False),
        sa.Column("section_code", sa.String(length=10), nullable=False),
        sa.Column("instructor_id", sa.Integer(), nullable=True),
        sa.Column(
            "capacity",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("40"),
        ),
        sa.Column(
            "enrolled_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.ForeignKeyConstraint(
            ["course_id"],
            ["courses.id"],
            name=op.f("fk_course_sections_course_id_courses"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["semester_id"],
            ["semesters.id"],
            name=op.f("fk_course_sections_semester_id_semesters"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["instructor_id"],
            ["professors.id"],
            name=op.f("fk_course_sections_instructor_id_professors"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_course_sections")),
        sa.UniqueConstraint(
            "course_id",
            "semester_id",
            "section_code",
            name="uq_course_sections_course_semester_code",
        ),
    )
    op.create_index(
        op.f("ix_course_sections_course_id"),
        "course_sections",
        ["course_id"],
    )
    op.create_index(
        op.f("ix_course_sections_semester_id"),
        "course_sections",
        ["semester_id"],
    )

    # ── 2. Backfill: one section "A" per existing course offering ────────────
    # Only courses whose semester_offered matches a semesters.name row get a
    # section. Anything unparseable was already filtered out in the previous
    # migration's backfill of semesters.
    op.execute(
        """
        INSERT INTO course_sections (
            course_id, semester_id, section_code, instructor_id,
            capacity, enrolled_count
        )
        SELECT
            c.id AS course_id,
            s.id AS semester_id,
            'A' AS section_code,
            c.instructor_id,
            40 AS capacity,
            COALESCE(
                (SELECT COUNT(*) FROM student_enrollments se
                 WHERE se.course_id = c.id AND se.semester = c.semester_offered),
                0
            ) AS enrolled_count
        FROM courses c
        JOIN semesters s ON s.name = c.semester_offered
        WHERE c.semester_offered IS NOT NULL
        ON CONFLICT (course_id, semester_id, section_code) DO NOTHING;
        """
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_course_sections_semester_id"), table_name="course_sections")
    op.drop_index(op.f("ix_course_sections_course_id"), table_name="course_sections")
    op.drop_table("course_sections")
