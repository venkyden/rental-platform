"""move-in and move-out inventories both parties fill in and sign

Revision ID: b3d5f7a9c1e4
Revises: a2c4e6f8b0d3
Create Date: 2026-12-30
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "b3d5f7a9c1e4"
down_revision = "a2c4e6f8b0d3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("inventories", sa.Column("details", sa.String(), nullable=True))  # encrypted JSON
    op.add_column("inventories", sa.Column("additions", sa.String(), nullable=True))  # encrypted JSON
    op.add_column("inventories", sa.Column("version", sa.Integer(), nullable=False, server_default="1"))
    op.add_column("inventories", sa.Column("document_key", sa.String(), nullable=True))
    op.add_column("inventories", sa.Column("document_hash", sa.String(), nullable=True))
    op.add_column("inventories", sa.Column("step_up", postgresql.JSONB(), nullable=True))
    op.add_column("inventories", sa.Column("manifest", postgresql.JSONB(), nullable=True))
    op.add_column("inventories", sa.Column("completed_at", sa.DateTime(), nullable=True))
    op.add_column("inventory_items", sa.Column("position", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("inventory_items", sa.Column("quantity", sa.Integer(), nullable=True))
    op.add_column("inventory_items", sa.Column(
        "entry_item_id", postgresql.UUID(as_uuid=True),
        sa.ForeignKey("inventory_items.id", ondelete="SET NULL"), nullable=True))
    # Not looked at yet: the report can't be signed until someone says what state it is in.
    op.alter_column("inventory_items", "condition", nullable=True)


def downgrade() -> None:
    op.execute("DELETE FROM inventory_items WHERE condition IS NULL")
    op.alter_column("inventory_items", "condition", nullable=False)
    for column in ("entry_item_id", "quantity", "position"):
        op.drop_column("inventory_items", column)
    for column in ("completed_at", "manifest", "step_up", "document_hash", "document_key", "version", "additions",
                   "details"):
        op.drop_column("inventories", column)
