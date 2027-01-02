"""How long a landlord's bank details are kept for the first payment of a lease."""

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutils import utcnow
from app.models.visits_and_leases import Lease

KEPT_FOR = timedelta(days=60)  # after the lease starts; the privacy notice says so


def oldest_start_kept() -> date:
    return utcnow().date() - KEPT_FOR


async def erase_old_bank_details(db: AsyncSession) -> int:
    """The account goes even if nobody confirmed the payment; the dates marked stay."""
    leases = (await db.scalars(select(Lease).where(
        Lease.first_payment.is_not(None), Lease.start_date < oldest_start_kept()).with_for_update())).all()
    erased = 0
    for lease in leases:
        record = lease.first_payment or {}
        marks = {part: record[part] for part in ("deposit", "rent") if part in record}
        if marks != record:
            lease.first_payment = marks
            erased += 1
    await db.commit()
    return erased
