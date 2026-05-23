"""backfill course_sections from schedules + student_enrollments

Revision ID: backfill_course_sections
Revises: add_course_sections_table
Create Date: 2026-05-22 13:00:00.000000

The original Step 2 migration tried to backfill course_sections by joining
courses.semester_offered to semesters.name. That never matched any rows
because courses.semester_offered stores just the season ("Fall", "Spring")
while semesters.name is season + year ("Fall 2026").

The actual source of truth for "course X was offered in semester Y" is the
schedules and student_enrollments tables, which both carry full season+year
strings. This migration backfills from the union of those two sources.

Idempotent: ON CONFLICT DO NOTHING on the unique (course_id, semester_id,
section_code) key, so re-running is safe.
"""

from typing import Sequence, Union

from alembic import op


revision: str = "backfill_course_sections"
down_revision: Union[str, None] = "add_course_sections_table"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    op.execute(
        """
        INSERT INTO course_sections (
            course_id, semester_id, section_code, instructor_id,
            capacity, enrolled_count
        )
        SELECT
            pair.course_id,
            s.id AS semester_id,
            'A' AS section_code,
            c.instructor_id,
            40 AS capacity,
            COALESCE(
                (SELECT COUNT(*) FROM student_enrollments se
                 WHERE se.course_id = pair.course_id
                   AND se.semester = pair.semester),
                0
            ) AS enrolled_count
        FROM (
            SELECT DISTINCT course_id, semester
            FROM schedules
            WHERE semester IS NOT NULL
            UNION
            SELECT DISTINCT course_id, semester
            FROM student_enrollments
            WHERE semester IS NOT NULL
        ) AS pair
        JOIN semesters s ON s.name = pair.semester
        JOIN courses c ON c.id = pair.course_id
        ON CONFLICT (course_id, semester_id, section_code) DO NOTHING;
        """
    )


def downgrade() -> None:
    # No clean way to know which sections were created by this migration vs
    # by the previous one's (no-op) backfill, so downgrade is a no-op. To
    # fully undo, downgrade past add_course_sections_table which drops the
    # whole table.
    pass
