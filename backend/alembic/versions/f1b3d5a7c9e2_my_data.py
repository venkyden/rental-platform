"""withdrawing consent to the face check; no names in older notifications

Revision ID: f1b3d5a7c9e2
Revises: e8a1c3d5f7b9
Create Date: 2026-12-30

A withdrawn consent stays as proof, so consenting again adds a row: only one may be in
force per person and wording. Notifications written before December 2026 held the other
person's name, or their words, as text. They become the facts newer ones are made from.
"""

import json

from alembic import op
import sqlalchemy as sa

revision = "f1b3d5a7c9e2"
down_revision = "e8a1c3d5f7b9"
branch_labels = None
depends_on = None

_UNIQUE = "uq_biometric_consents_user_version"
_QUESTION = "New question about "


def without_name(title: str, message: str, home: str | None) -> tuple[str, str, dict | None] | None:
    """(title, message, facts) with nobody's name or words, or None if there were none."""
    if title == "New Application Received" and " applied for " in message:
        home = message.split(" applied for ", 1)[1]
        return "New application", f"Someone applied for “{home}”.", {"kind": "application_received", "home": home}
    if title.startswith("New message from "):
        if home is None:
            return "New message", "Someone wrote to you.", None
        return "New message", f"Someone wrote to you about “{home}”.", {"kind": "message", "home": home}
    if title.startswith(_QUESTION):
        home = title[len(_QUESTION):]
        return "New question about your listing", f"Someone has a question about “{home}”.", {
            "kind": "question", "home": home}
    if title == "New Incident Report" and " reported an incident: " in message:
        subject = message.split(" reported an incident: ", 1)[1]
        return "New problem reported", f"Someone reported a problem: {subject}.", {
            "kind": "dispute_created", "subject": subject}
    if title == "Response to Incident Report" and " responded to your report: " in message:
        subject = message.split(" responded to your report: ", 1)[1]
        return "Answer to the problem you reported", f"Someone answered the problem you reported: {subject}.", {
            "kind": "dispute_responded", "subject": subject}
    if title == "New Matched Tenant" and " is a " in message:
        return title, "Someone is a " + message.rsplit(" is a ", 1)[1], None
    return None


def upgrade() -> None:
    op.add_column("biometric_consents", sa.Column("withdrawn_at", sa.DateTime(), nullable=True))
    op.drop_constraint(_UNIQUE, "biometric_consents", type_="unique")
    op.create_index(_UNIQUE, "biometric_consents", ["user_id", "consent_version"], unique=True,
                    postgresql_where=sa.text("withdrawn_at IS NULL"))

    db = op.get_bind()
    older = db.execute(sa.text("""
        SELECT n.id, n.title, n.message, p.title AS home
        FROM notifications n
        LEFT JOIN conversations c ON c.id::text = lower(substring(n.action_url from '[0-9a-fA-F-]{36}'))
        LEFT JOIN properties p ON p.id = c.property_id
        WHERE n.extra_data IS NULL
    """)).all()
    for row in older:
        if new := without_name(row.title, row.message, row.home):
            title, message, facts = new
            db.execute(
                sa.text("UPDATE notifications SET title = :title, message = :message, extra_data = :facts WHERE id = :id"),
                {"id": row.id, "title": title, "message": message, "facts": json.dumps(facts) if facts else None})


def downgrade() -> None:
    # Without the column a withdrawn consent would count as given again. Names don't come back.
    op.execute("DELETE FROM biometric_consents WHERE withdrawn_at IS NOT NULL")
    op.drop_index(_UNIQUE, "biometric_consents")
    op.create_unique_constraint(_UNIQUE, "biometric_consents", ["user_id", "consent_version"])
    op.drop_column("biometric_consents", "withdrawn_at")
