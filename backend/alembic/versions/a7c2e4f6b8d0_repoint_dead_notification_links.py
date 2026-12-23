"""repoint stored notification links at pages that exist

Revision ID: a7c2e4f6b8d0
Revises: c4e6a8b0d2f4
Create Date: 2026-10-27

Notifications used to link to /applications/{id}, /visits/{id},
/messages/{id} and /profile/verification, none of which has a page, so the
bell, the email and WhatsApp all led to a 404. New notifications use real
pages; this rewrites the ones already stored. An application link goes to
/applications for the applicant and to /applications/received for anyone
else (the landlord). Real pages such as /applications/{id}/lease are left
alone. Not reversible: the old links were broken.
"""

from alembic import op

revision = "a7c2e4f6b8d0"
down_revision = "c4e6a8b0d2f4"
branch_labels = None
depends_on = None

APPLICATION_LINK = r"^/applications/[0-9a-fA-F-]{36}$"


def upgrade() -> None:
    op.execute(
        f"""
        UPDATE notifications n
        SET action_url = CASE WHEN a.tenant_id = n.user_id THEN '/applications'
                              ELSE '/applications/received' END
        FROM applications a
        WHERE n.action_url ~ '{APPLICATION_LINK}'
          AND a.id::text = lower(substring(n.action_url from 15))
        """
    )
    # Applications deleted since: the reader's own list is the closest page.
    op.execute(f"UPDATE notifications SET action_url = '/applications' WHERE action_url ~ '{APPLICATION_LINK}'")
    op.execute(
        "UPDATE notifications SET action_url = '/dashboard' WHERE action_url ~ '^/visits/[^/]+$'"
    )
    op.execute(
        "UPDATE notifications SET action_url = '/inbox?conversation=' || substring(action_url from 11) "
        "WHERE action_url ~ '^/messages/[^/]+$'"
    )
    op.execute("UPDATE notifications SET action_url = '/verification' WHERE action_url = '/profile/verification'")


def downgrade() -> None:
    pass
