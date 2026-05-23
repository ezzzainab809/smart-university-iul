"""make semester registration datetimes timezone-aware

Revision ID: semester_datetimes_tz_aware
Revises: drop_operational_legacy_columns
Create Date: 2026-05-22 17:00:00.000000

The registration window columns on ``semesters`` (registration_opens_at,
registration_closes_at, add_drop_closes_at) were created as TIMESTAMP
WITHOUT TIME ZONE. The frontend (and Pydantic) round-trips them as
timezone-aware ISO strings, which asyncpg refuses to insert into a naive
column. This migration converts the columns to TIMESTAMP WITH TIME ZONE
and reinterprets existing values as UTC (matching the convention used
in the original Step 1 backfill).
"""

from typing import Sequence, Union

from alembic import op


revision: str = "semester_datetimes_tz_aware"
down_revision: Union[str, None] = "drop_operational_legacy_columns"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


_COLUMNS = (
    "registration_opens_at",
    "registration_closes_at",
    "add_drop_closes_at",
)


def upgrade() -> None:
    for col in _COLUMNS:
        op.execute(
            f"ALTER TABLE semesters "
            f"ALTER COLUMN {col} TYPE TIMESTAMP WITH TIME ZONE "
            f"USING {col} AT TIME ZONE 'UTC'"
        )


def downgrade() -> None:
    for col in _COLUMNS:
        op.execute(
            f"ALTER TABLE semesters "
            f"ALTER COLUMN {col} TYPE TIMESTAMP WITHOUT TIME ZONE "
            f"USING {col} AT TIME ZONE 'UTC'"
        )
