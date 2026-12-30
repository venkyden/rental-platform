"""notifications can wait for a daily or weekly summary

Revision ID: c5e7a9b1d3f4
Revises: b3d5f7a9c1e4
Create Date: 2026-12-30
"""

import sqlalchemy as sa
from alembic import op

revision = "c5e7a9b1d3f4"
down_revision = "b3d5f7a9c1e4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("notifications", sa.Column(
        "waits_for_summary", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column("notifications", "waits_for_summary")
