"""add semesters table + backfill from existing semester strings

Revision ID: add_semesters_table
Revises: unify_faculty_members
Create Date: 2026-05-22 12:00:00.000000

Step 1 of the registration feature. Adds a new ``semesters`` table that will
eventually replace the free-text ``semester`` strings sprinkled across
``student_enrollments``, ``schedules``, ``courses.semester_offered`` and
``financial_records``. This migration only ADDS the table and backfills it
from the union of distinct existing strings — no other tables are touched.

Placeholder dates are picked per semester type so the NOT NULL constraints
are satisfied; admins can edit them through the admin UI later.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "add_semesters_table"
down_revision: Union[str, None] = "unify_faculty_members"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


semestertype_enum = postgresql.ENUM(
    "Fall", "Spring", "Summer", "Winter", name="semestertype"
)


def upgrade() -> None:
    bind = op.get_bind()

    # ── 1. Ensure semestertype enum exists ───────────────────────────────────
    semestertype_enum.create(bind, checkfirst=True)

    # ── 2. Create semesters table ────────────────────────────────────────────
    op.create_table(
        "semesters",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=50), nullable=False),
        sa.Column(
            "type",
            postgresql.ENUM(name="semestertype", create_type=False),
            nullable=False,
        ),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("registration_opens_at", sa.DateTime(), nullable=False),
        sa.Column("registration_closes_at", sa.DateTime(), nullable=False),
        sa.Column("add_drop_closes_at", sa.DateTime(), nullable=False),
        sa.Column(
            "is_current",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_semesters")),
    )
    op.create_index(
        op.f("uq_semesters_name"),
        "semesters",
        ["name"],
        unique=True,
    )
    # Partial unique index: only one row can have is_current = true at a time.
    op.create_index(
        "uq_semesters_is_current",
        "semesters",
        ["is_current"],
        unique=True,
        postgresql_where=sa.text("is_current = true"),
    )

    # ── 3. Backfill from union of distinct existing semester strings ─────────
    # Strings are expected to look like "Spring 2026" / "Fall 2025". Anything
    # that doesn't parse cleanly into a known type + 4-digit year is skipped.
    op.execute(
        """
        WITH raw_semesters AS (
            SELECT DISTINCT TRIM(sem) AS sem FROM (
                SELECT semester AS sem FROM student_enrollments WHERE semester IS NOT NULL
                UNION
                SELECT semester AS sem FROM schedules WHERE semester IS NOT NULL
                UNION
                SELECT semester_offered AS sem FROM courses WHERE semester_offered IS NOT NULL
                UNION
                SELECT semester AS sem FROM financial_records WHERE semester IS NOT NULL
            ) AS combined
            WHERE TRIM(sem) <> ''
        ),
        parsed AS (
            SELECT
                sem AS name,
                INITCAP(SPLIT_PART(sem, ' ', 1)) AS type_str,
                NULLIF(SPLIT_PART(sem, ' ', 2), '')::int AS year
            FROM raw_semesters
            WHERE sem ~ '^(Spring|Summer|Fall|Winter)\\s+[0-9]{4}$'
        )
        INSERT INTO semesters (
            name, type, year,
            start_date, end_date,
            registration_opens_at, registration_closes_at, add_drop_closes_at,
            is_current
        )
        SELECT
            name,
            type_str::semestertype,
            year,
            -- placeholder start/end dates per type
            CASE type_str
                WHEN 'Spring' THEN MAKE_DATE(year, 2, 1)
                WHEN 'Summer' THEN MAKE_DATE(year, 6, 1)
                WHEN 'Fall'   THEN MAKE_DATE(year, 9, 1)
                WHEN 'Winter' THEN MAKE_DATE(year, 1, 5)
            END AS start_date,
            CASE type_str
                WHEN 'Spring' THEN MAKE_DATE(year, 5, 31)
                WHEN 'Summer' THEN MAKE_DATE(year, 8, 15)
                WHEN 'Fall'   THEN MAKE_DATE(year, 12, 31)
                WHEN 'Winter' THEN MAKE_DATE(year, 1, 25)
            END AS end_date,
            -- registration opens 30 days before start, closes the day before
            CASE type_str
                WHEN 'Spring' THEN MAKE_DATE(year, 2, 1) - INTERVAL '30 days'
                WHEN 'Summer' THEN MAKE_DATE(year, 6, 1) - INTERVAL '30 days'
                WHEN 'Fall'   THEN MAKE_DATE(year, 9, 1) - INTERVAL '30 days'
                WHEN 'Winter' THEN MAKE_DATE(year, 1, 5) - INTERVAL '30 days'
            END AS registration_opens_at,
            CASE type_str
                WHEN 'Spring' THEN MAKE_DATE(year, 2, 1) - INTERVAL '1 day'
                WHEN 'Summer' THEN MAKE_DATE(year, 6, 1) - INTERVAL '1 day'
                WHEN 'Fall'   THEN MAKE_DATE(year, 9, 1) - INTERVAL '1 day'
                WHEN 'Winter' THEN MAKE_DATE(year, 1, 5) - INTERVAL '1 day'
            END AS registration_closes_at,
            -- add/drop closes 14 days after start
            CASE type_str
                WHEN 'Spring' THEN MAKE_DATE(year, 2, 1) + INTERVAL '14 days'
                WHEN 'Summer' THEN MAKE_DATE(year, 6, 1) + INTERVAL '14 days'
                WHEN 'Fall'   THEN MAKE_DATE(year, 9, 1) + INTERVAL '14 days'
                WHEN 'Winter' THEN MAKE_DATE(year, 1, 5) + INTERVAL '14 days'
            END AS add_drop_closes_at,
            false AS is_current
        FROM parsed
        ON CONFLICT (name) DO NOTHING;
        """
    )

    # ── 4. Mark the most recent semester as current ──────────────────────────
    # Ordering: highest year first, then Fall > Summer > Spring > Winter
    # (Fall typically ends a year, so we treat it as the "latest" for a year).
    op.execute(
        """
        UPDATE semesters
        SET is_current = true
        WHERE id = (
            SELECT id FROM semesters
            ORDER BY
                year DESC,
                CASE type
                    WHEN 'Fall' THEN 4
                    WHEN 'Summer' THEN 3
                    WHEN 'Spring' THEN 2
                    WHEN 'Winter' THEN 1
                END DESC
            LIMIT 1
        );
        """
    )


def downgrade() -> None:
    op.drop_index("uq_semesters_is_current", table_name="semesters")
    op.drop_index(op.f("uq_semesters_name"), table_name="semesters")
    op.drop_table("semesters")
    # Note: we don't drop the semestertype enum here because future migrations
    # (course_sections etc.) will keep using it. If you really need to undo
    # everything, drop the enum manually after this downgrade.
