"""Keep an account's name still while a document is being compared with it.

Reading a paper takes seconds. Without this, someone could change their name in that
time and have the result saved on the new one. The lock belongs to the database
transaction, so it ends by itself when the request commits, fails or is dropped.
"""
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


def _key(user: User):
    return func.hashtextextended(f"account-name:{user.id}", 0)


async def hold_name(db: AsyncSession, user: User) -> None:
    """Call before comparing a document with the name. Several checks may run at once."""
    await db.execute(select(func.pg_advisory_xact_lock_shared(_key(user))))
    await db.refresh(user)


async def may_rename(db: AsyncSession, user: User) -> bool:
    """False while a check is running. Reloads the user, so a check that just ended counts."""
    free = (await db.execute(select(func.pg_try_advisory_xact_lock(_key(user))))).scalar()
    await db.refresh(user)
    return bool(free)
