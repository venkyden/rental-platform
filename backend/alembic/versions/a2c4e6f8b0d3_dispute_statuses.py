"""incidents can wait for an answer and be closed

Revision ID: a2c4e6f8b0d3
Revises: f1b3d5a7c9e2
Create Date: 2026-12-30

The code has used AWAITING_RESPONSE and CLOSED since verdicts were dropped, but the
database never knew them: closing an incident failed. Rows with a status the code no
longer knows could not be read; they take its successor.
"""

from alembic import op

revision = "a2c4e6f8b0d3"
down_revision = "f1b3d5a7c9e2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # A new label can only be used once the transaction that adds it is over.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE dispute_status_enum ADD VALUE IF NOT EXISTS 'AWAITING_RESPONSE'")
        op.execute("ALTER TYPE dispute_status_enum ADD VALUE IF NOT EXISTS 'CLOSED'")
    op.execute("UPDATE disputes SET status = 'CLOSED' WHERE status IN ('RESOLVED', 'DISMISSED')")
    op.execute("UPDATE disputes SET status = 'AWAITING_RESPONSE' WHERE status = 'EVIDENCE_NEEDED'")


def downgrade() -> None:
    """PostgreSQL can't drop a label, and the older code never wrote these two."""
