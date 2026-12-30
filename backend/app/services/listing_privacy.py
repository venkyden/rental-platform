"""
Who may see where a home is, and who is behind a message.

A listing shows its city, postcode and an approximate position to everyone. The
street is for the owner, and for a student the landlord has accepted, who has a
visit booked there, or who has a lease on it.
"""

import re
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select, union
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application import Application, ApplicationStatus
from app.models.user import User
from app.models.visits_and_leases import Lease, VisitSlot
from app.routers.auth import _is_part_of_name

ERASED = "[Deleted]"
ERASED_USER = "[Deleted User]"


async def streets_open_to(db: AsyncSession, user_id: UUID, property_ids: list[UUID]) -> set[UUID]:
    """Which of these homes' street addresses this student may see."""
    if not property_ids:
        return set()
    rows = await db.execute(union(
        select(Application.property_id).where(
            Application.tenant_id == user_id, Application.property_id.in_(property_ids),
            Application.status == ApplicationStatus.APPROVED),
        select(VisitSlot.property_id).where(
            VisitSlot.tenant_id == user_id, VisitSlot.property_id.in_(property_ids),
            VisitSlot.is_booked.is_(True)),
        select(Lease.property_id).where(
            Lease.tenant_id == user_id, Lease.property_id.in_(property_ids)),
    ))
    return {row[0] for row in rows}


def _round_distance(entry):
    # Three exact distances to known stops would give the position away again.
    if not isinstance(entry, str):
        return entry
    return re.sub(r"— (\d+)m$", lambda m: f"— {max(100, round(int(m[1]), -2))}m", entry)


def without_street(listing: dict) -> dict:
    """A serialised listing as someone who may not see its street gets it."""
    hidden = {**listing, "address_line1": None, "address_line2": None}
    for axis in ("latitude", "longitude"):  # two decimals: about a kilometre
        if listing.get(axis) is not None:
            hidden[axis] = round(Decimal(listing[axis]), 2)
    for places in ("public_transport", "nearby_landmarks"):
        hidden[places] = [_round_distance(p) for p in listing.get(places) or []]
    return hidden


def place_of(prop, street_open: bool) -> str:
    if street_open and prop.address_line1 != ERASED:
        return f"{prop.address_line1}, {prop.city}"
    return prop.city


def given_name(user) -> str | None:
    """The given name alone, or None when it can't be told from the surname.

    full_name is free text: a single token may be a bare surname, and casing can't
    disambiguate "DUPONT Marc" (NOM Prénom) from "MARC Dupont" (caps given name) —
    same shape, opposite meaning. Any all-caps token therefore makes the name
    ambiguous: degrade to None rather than guess and leak a surname. Only the plain
    "Prénom Nom" shape emits its first token. The dedicated first_name column is
    authoritative when set; the heuristic is the fallback for legacy profiles.
    """
    first = (getattr(user, "first_name", None) or "").strip() or None
    if first and user.full_name and not _is_part_of_name(first, user.full_name):
        first = None  # typed before the name was checked: never next to the badge
    if first is None:
        tokens = (user.full_name or "").split()
        if len(tokens) >= 2 and not any(t.isupper() and len(t) > 1 for t in tokens):
            first = tokens[0]
    return first


def name_shown(user: User | None, in_full: bool) -> str | None:
    if user is None:
        return None
    if in_full or user.full_name == ERASED_USER:
        return user.full_name
    return given_name(user)
