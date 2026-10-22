"""purge nationality, gender and family-situation criteria from stored data

Code pénal art. 225-1 forbids selecting tenants on nationality, sex or family
situation. The settings page used to let landlords pick "French preferred" and
exclude families, and tenants enter nationality and gender. The API now drops
those keys on write; this removes the ones already stored in
users.preferences, onboarding_responses.responses and the 'family' value from
properties.accepted_tenant_types.

Downgrade is a no-op: the removed values are deliberately not recoverable.

Revision ID: b4d59f69a2fa
Revises: e3a5c7d9f1b2
Create Date: 2026-10-22
"""

import json

import sqlalchemy as sa
from alembic import op

revision = "b4d59f69a2fa"
down_revision = "e3a5c7d9f1b2"
branch_labels = None
depends_on = None

# Frozen copy of app.services.protected_criteria: a migration must not change
# behaviour when application code changes later.
_KEYS = {"nationality", "nationality_preference", "gender"}
_TENANT_TYPES = {"family"}


def _clean_types(types):
    if not isinstance(types, list):
        return types
    return [t for t in types if not (isinstance(t, str) and t.lower() in _TENANT_TYPES)]


def _strip(value):
    if isinstance(value, dict):
        out = {}
        for key, item in value.items():
            if isinstance(key, str) and key.lower() in _KEYS:
                continue
            out[key] = _clean_types(item) if key == "accepted_tenant_types" else _strip(item)
        return out
    return value


def _load(raw):
    return json.loads(raw) if isinstance(raw, str) else raw


def _rewrite(conn, table, column, clean):
    cast = _type(conn, table, column)
    rows = conn.execute(
        sa.text(f"SELECT id, {column} FROM {table} WHERE {column} IS NOT NULL")
    ).fetchall()
    for row_id, raw in rows:
        value = _load(raw)
        cleaned = clean(value)
        if cleaned != value:
            conn.execute(
                sa.text(f"UPDATE {table} SET {column} = CAST(:v AS {cast}) WHERE id = :id"),
                {"v": json.dumps(cleaned), "id": row_id},
            )


def _type(conn, table, column):
    for col in sa.inspect(conn).get_columns(table):
        if col["name"] == column:
            return "jsonb" if "JSONB" in str(col["type"]).upper() else "json"
    return "json"


def upgrade() -> None:
    conn = op.get_bind()
    tables = set(sa.inspect(conn).get_table_names())
    if "users" in tables:
        _rewrite(conn, "users", "preferences", _strip)
    if "onboarding_responses" in tables:
        _rewrite(conn, "onboarding_responses", "responses", _strip)
    if "properties" in tables:
        _rewrite(conn, "properties", "accepted_tenant_types", _clean_types)


def downgrade() -> None:
    pass
