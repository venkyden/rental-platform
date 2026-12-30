"""agencies, and their fees on listings

Revision ID: d6f8b0c2e4a5
Revises: c5e7a9b1d3f4
Create Date: 2026-12-30
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "d6f8b0c2e4a5"
down_revision = "c5e7a9b1d3f4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "agencies",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"),
                  nullable=False, unique=True),
        sa.Column("siren", sa.String(9), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("run_by_user", sa.Boolean, nullable=False),
        sa.Column("card_number", sa.String(40), nullable=False),
        sa.Column("card_issuer", sa.String(120), nullable=False),
        sa.Column("card_expires_on", sa.Date, nullable=False),
        sa.Column("approved_until", sa.Date),
        sa.Column("guarantor", sa.String(300), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, index=True),
        sa.Column("decision_reason", sa.Text),
        sa.Column("decided_at", sa.DateTime),
        sa.Column("decided_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("submitted_at", sa.DateTime, nullable=False),
    )
    op.add_column("properties", sa.Column("by_agency", sa.Boolean, nullable=False, server_default="false"))
    op.add_column("properties", sa.Column("agency_fee_zone", sa.String(20)))
    op.add_column("properties", sa.Column("agency_fee", sa.Numeric(8, 2)))
    op.add_column("properties", sa.Column("agency_inventory_fee", sa.Numeric(8, 2)))
    # Homes an agency account has already listed.
    op.execute("UPDATE properties SET by_agency = true FROM users "
               "WHERE users.id = properties.landlord_id AND (users.role::text = 'property_manager' "
               "OR users.available_roles::text LIKE '%property_manager%')")


def downgrade() -> None:
    for column in ("agency_inventory_fee", "agency_fee", "agency_fee_zone", "by_agency"):
        op.drop_column("properties", column)
    op.drop_table("agencies")
