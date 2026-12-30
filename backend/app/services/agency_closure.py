"""Takes an agency's listings offline when it may no longer publish."""

import logging
from datetime import date

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.agency import Agency
from app.models.property import Property
from app.models.user import User
from app.routers.reports import _send
from app.services import listing_closure

logger = logging.getLogger(__name__)


def _online(user_id):
    return (Property.landlord_id == user_id, Property.by_agency.is_(True), Property.status == "active")


async def take_offline(db: AsyncSession, user_id) -> list[listing_closure.CancelledVisit]:
    """Returns the visits people expected, to tell them after the commit. Doesn't commit."""
    visits = []
    for home in await db.scalars(select(Property).where(*_online(user_id))):
        home.status = "inactive"
        visits += await listing_closure.cancel_visits(db, home)
    return visits


async def close_expired_agencies(db: AsyncSession) -> int:
    """Every night: listings of agencies whose card has expired. Returns how many agencies."""
    expired = (await db.execute(
        select(Agency.id, Agency.user_id, Agency.name, User.email).join(User, User.id == Agency.user_id)
        .where(Agency.approved_until < date.today(), exists().where(*_online(Agency.user_id))))).all()
    closed = 0
    for agency_id, user_id, name, email in expired:
        # Read again under lock: a new card may have just been approved.
        still = await db.scalar(select(Agency.id).where(
            Agency.id == agency_id, Agency.approved_until < date.today()).with_for_update())
        visits = await take_offline(db, user_id) if still else []
        await db.commit()
        if not still:
            continue
        closed += 1
        await _send(
            email, "Votre carte professionnelle a expiré / Your professional card has expired — Roomivo",
            f"La carte professionnelle de {name} a expiré : vos annonces ne sont plus en ligne et les visites à venir "
            "sont annulées. Envoyez votre nouvelle carte sur la page Vérifications si ce n'est pas déjà "
            "fait. Vous pourrez republier vos annonces dès qu'elle sera validée.\n\n"
            f"The professional card of {name} has expired: your listings are offline and upcoming visits are cancelled. "
            "Send your new card on the Checks page if you haven't yet. You can "
            "publish your listings again once it is approved.")
        await listing_closure.tell_visitors(db, visits)
    logger.info("Agencies with an expired card taken offline: %s", closed)
    return closed
