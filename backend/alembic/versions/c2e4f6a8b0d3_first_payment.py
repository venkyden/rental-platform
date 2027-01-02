"""when the deposit is due, and the first payment of a signed lease

Revision ID: c2e4f6a8b0d3
Revises: b1d3e5f7a9c2
Create Date: 2027-01-02
"""

import sqlalchemy as sa
from alembic import op

revision = "c2e4f6a8b0d3"
down_revision = "b1d3e5f7a9c2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for table in ("properties", "leases"):
        op.add_column(table, sa.Column("deposit_due", sa.String(10), nullable=False, server_default="signing"))
    op.add_column("leases", sa.Column("first_payment", sa.String, nullable=True))


def downgrade() -> None:
    op.drop_column("leases", "first_payment")
    for table in ("leases", "properties"):
        op.drop_column(table, "deposit_due")
