"""how a listing's charges are paid

Revision ID: e7a9c1d3f5b6
Revises: d6f8b0c2e4a5
Create Date: 2026-12-30
"""

import sqlalchemy as sa
from alembic import op

revision = "e7a9c1d3f5b6"
down_revision = "d6f8b0c2e4a5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("properties", sa.Column("charges_mode", sa.String(20)))


def downgrade() -> None:
    op.drop_column("properties", "charges_mode")
