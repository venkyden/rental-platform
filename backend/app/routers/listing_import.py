"""An agency adds or updates many homes at once from a file. New ones are drafts: photos and
every publishing check come afterwards, home by home."""

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.timeutils import naive_utcnow
from app.models.agency import Agency
from app.models.property import Property
from app.models.user import User
from app.routers.agencies import _agency_user
from app.routers.properties import _plain, _refresh_furnished, refuse_if_not_lawful_online
from app.services import listing_file
from app.services.agency_rules import card_problem

router = APIRouter(prefix="/agencies/homes", tags=["Agencies"])
MAX_BYTES = 2 * 1024 * 1024
ADDRESS = ("address_line1", "address_line2", "city", "postal_code")


def _key(home) -> tuple:
    return tuple(_plain(text) for text in (home.title, home.address_line1, home.postal_code))


def _update(listing: Property, line: listing_file.Line) -> str | None:
    """Writes what the line fills in; an empty cell keeps what is there. Returns what forbids it."""
    given = line.home.model_dump(exclude_unset=True)
    if any(_plain(given[field]) != _plain(getattr(listing, field)) for field in ADDRESS if field in given):
        return "address_changed"  # the checks and photos of a home belong to its address
    for field, value in given.items():
        setattr(listing, field, value)
    listing.charges_included = False  # the file gives the rent without charges
    listing.agency_reference = line.reference
    _refresh_furnished(listing)
    if listing.status == "active":
        try:
            refuse_if_not_lawful_online(listing)
        except HTTPException as refusal:
            return refusal.detail if str(refusal.detail).startswith("agency_") else "online_refused"
    return None


@router.get("/model")
async def model(_: User = Depends(_agency_user)):
    return Response(listing_file.model_file(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="roomivo-logements.csv"'})


@router.post("")
@limiter.limit("20/hour")
async def add_or_update_homes(request: Request,  # noqa: ARG001 (consumed by @limiter)
                              file: UploadFile = File(...), user: User = Depends(_agency_user),
                              db: AsyncSession = Depends(get_db)):
    """All the homes or none. A known reference updates its home; one missing from the file is left as it is."""
    content = await file.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise HTTPException(413, {"code": "too_heavy"})
    # Locked: the same file sent twice at once must not add the homes twice.
    agency = await db.scalar(select(Agency).where(Agency.user_id == user.id).with_for_update())
    if problem := card_problem(agency):
        raise HTTPException(403, {"code": problem})
    try:
        lines, problems = listing_file.read_homes(content)
    except listing_file.FileProblem as error:
        raise HTTPException(422, {"code": error.code, "columns": error.columns}) from error

    listings = list(await db.scalars(
        select(Property).where(Property.landlord_id == user.id, Property.status != "deleted")))
    by_reference = {_plain(listing.agency_reference): listing for listing in listings
                    if listing.by_agency and listing.agency_reference}
    by_key = {_key(listing): listing for listing in listings}
    seen, new = set(), []
    for line in lines:
        reference = _plain(line.reference)
        same = by_key.get(_key(line.home))
        # A home typed by hand has no reference yet: it takes the one in the file.
        listing = by_reference.get(reference) or (same if same and same.by_agency and not same.agency_reference else None)
        if reference in seen:
            problem = "reference_twice"
        elif listing:
            problem = _update(listing, line)
        elif same:
            problem = "duplicate"
        else:
            # Not placed on the map here: the free address service forbids bulk use. Each home is
            # placed when its photos are taken on site or when it is published.
            problem = None
            listing = Property(landlord_id=user.id, by_agency=True, status="draft",
                               agency_reference=line.reference, **line.home.model_dump())
            by_key[_key(line.home)] = listing
            new.append(listing)
        seen.add(reference)
        if problem:
            problems.append({"line": line.number, "column": "reference", "problem": problem})
    if problems:
        raise HTTPException(422, {"code": "lines", "problems": sorted(problems, key=lambda p: p["line"])})

    changed = [listing for listing in listings if db.is_modified(listing)]
    for listing in changed:
        listing.updated_at = naive_utcnow()
    db.add_all(new)
    await db.commit()
    return {"added": len(new), "updated": len(changed)}
