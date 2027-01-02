"""which version of the terms each person accepted, and when

Revision ID: d4f6a8b0c2e5
Revises: c2e4f6a8b0d3
Create Date: 2027-01-02
"""

import sqlalchemy as sa
from alembic import op

revision = "d4f6a8b0c2e5"
down_revision = "c2e4f6a8b0d3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("terms_acceptances", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "terms_acceptances")
