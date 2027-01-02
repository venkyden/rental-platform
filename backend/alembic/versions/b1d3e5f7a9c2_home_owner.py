"""who owns a home: the landlord, a family property company or another company

Revision ID: b1d3e5f7a9c2
Revises: a9c1e3f5b7d8
Create Date: 2027-01-02
"""

import sqlalchemy as sa
from alembic import op

revision = "b1d3e5f7a9c2"
down_revision = "a9c1e3f5b7d8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("properties", sa.Column("owner", sa.JSON, nullable=True))


def downgrade() -> None:
    op.drop_column("properties", "owner")
