"""a landlord confirms a visit, on site or by video

Revision ID: e8a1c3d5f7b9
Revises: d6f8b0c2e4a6
Create Date: 2026-12-30

Visits booked before had a video link and no confirmation: they stay by video and
wait for the landlord's answer, with the link given once it comes.
"""

from alembic import op
import sqlalchemy as sa

revision = "e8a1c3d5f7b9"
down_revision = "d6f8b0c2e4a6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("visit_slots", sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("visit_slots", sa.Column("is_video", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.execute("UPDATE visit_slots SET is_video = true, meeting_link = NULL WHERE meeting_link IS NOT NULL")


def downgrade() -> None:
    op.drop_column("visit_slots", "is_video")
    op.drop_column("visit_slots", "confirmed_at")
