"""drop the OCR extraction cache table and the PII in it

Revision ID: b3d5f7a9c1e2
Revises: a7c9e1b3d5f7
Create Date: 2026-12-16

document_extractions kept every OCR result for good: full name, ID document
number, expiry, employer and salary in plain JSONB, keyed by file hash, with no
owner, no expiry and no erasure path. The cache now lives in Redis for 10
minutes (app/core/cache.py OCR_CACHE_TTL_SECONDS). Dropping the table deletes
the stored extractions; the downgrade recreates it empty.
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "b3d5f7a9c1e2"
down_revision = "a7c9e1b3d5f7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("DROP TABLE IF EXISTS document_extractions CASCADE")


def downgrade() -> None:
    op.create_table(
        "document_extractions",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("file_hash", sa.String(), nullable=False),
        sa.Column("extraction_data", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.TIMESTAMP(), server_default=sa.text("now()"), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_document_extractions_file_hash"), "document_extractions", ["file_hash"], unique=True
    )
