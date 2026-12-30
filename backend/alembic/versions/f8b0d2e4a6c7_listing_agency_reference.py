"""an agency's own reference for each home

Revision ID: f8b0d2e4a6c7
Revises: e7a9c1d3f5b6
Create Date: 2026-12-30
"""

import sqlalchemy as sa
from alembic import op

revision = "f8b0d2e4a6c7"
down_revision = "e7a9c1d3f5b6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("properties", sa.Column("agency_reference", sa.String(50)))


def downgrade() -> None:
    op.drop_column("properties", "agency_reference")
