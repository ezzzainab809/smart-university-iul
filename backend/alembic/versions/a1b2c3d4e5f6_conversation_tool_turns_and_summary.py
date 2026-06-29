"""conversation tool turns + summary columns

Revision ID: a1b2c3d4e5f6
Revises: f26dfa211f57
Create Date: 2026-06-14

Adds the bookkeeping needed for context-aware conversation (#7): persisting
tool-call/tool-result turns alongside ordinary messages (so follow-ups can be
grounded on previously retrieved data without re-calling tools) and storing the
rolling ``summary`` rows produced by long-conversation compaction.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = 'f26dfa211f57'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('conversation_logs', sa.Column('tool_calls', sa.Text(), nullable=True))
    op.add_column('conversation_logs', sa.Column('tool_call_id', sa.String(length=64), nullable=True))
    op.add_column('conversation_logs', sa.Column('name', sa.String(length=64), nullable=True))
    op.add_column('conversation_logs', sa.Column('summary_watermark_id', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('conversation_logs', 'summary_watermark_id')
    op.drop_column('conversation_logs', 'name')
    op.drop_column('conversation_logs', 'tool_call_id')
    op.drop_column('conversation_logs', 'tool_calls')
