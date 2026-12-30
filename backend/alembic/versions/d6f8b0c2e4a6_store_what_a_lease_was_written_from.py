"""store what an official lease was written from

Revision ID: d6f8b0c2e4a6
Revises: c4e6a8b0d2f4
Create Date: 2026-12-30

`terms` holds the landlord's answers (encrypted, like other personal data) so a lease
can be corrected without typing it all again; `template_version` names the official
model it was written on.
"""

from alembic import op
import sqlalchemy as sa

revision = "d6f8b0c2e4a6"
down_revision = "c4e6a8b0d2f4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("leases", sa.Column("terms", sa.String(), nullable=True))
    op.add_column("leases", sa.Column("template_version", sa.String(20), nullable=True))


def downgrade() -> None:
    op.drop_column("leases", "template_version")
    op.drop_column("leases", "terms")
