"""An agency adds many homes at once from a file. They are drafts: photos and every
publishing check come afterwards, home by home."""

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.agency import Agency
from app.models.property import Property
from app.models.user import User
from app.routers.agencies import _agency_user
from app.services import listing_file
from app.services.agency_rules import card_problem

router = APIRouter(prefix="/agencies/homes", tags=["Agencies"])
MAX_BYTES = 2 * 1024 * 1024


def _key(title: str, address: str, postal_code: str) -> tuple:
    return tuple(" ".join(text.split()).casefold() for text in (title, address, postal_code))


@router.get("/model")
async def model(_: User = Depends(_agency_user)):
    return Response(listing_file.model_file(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="roomivo-logements.csv"'})


@router.post("", status_code=201)
@limiter.limit("20/hour")
async def add_homes(request: Request,  # noqa: ARG001 (consumed by @limiter)
                    file: UploadFile = File(...), user: User = Depends(_agency_user),
                    db: AsyncSession = Depends(get_db)):
    """All the homes or none, so a corrected file can be sent again as it is."""
    content = await file.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise HTTPException(413, {"code": "too_heavy"})
    # Locked: the same file sent twice at once must not add the homes twice.
    agency = await db.scalar(select(Agency).where(Agency.user_id == user.id).with_for_update())
    if problem := card_problem(agency):
        raise HTTPException(403, {"code": problem})
    try:
        homes, problems = listing_file.read_homes(content)
    except listing_file.FileProblem as error:
        raise HTTPException(422, {"code": error.code, "columns": error.columns}) from error

    known = {_key(*row) for row in await db.execute(
        select(Property.title, Property.address_line1, Property.postal_code)
        .where(Property.landlord_id == user.id, Property.status != "deleted"))}
    for line, home in homes:
        key = _key(home.title, home.address_line1, home.postal_code)
        if key in known:
            problems.append({"line": line, "column": "titre", "problem": "duplicate"})
        known.add(key)
    if problems:
        raise HTTPException(422, {"code": "lines", "problems": sorted(problems, key=lambda p: p["line"])})

    # Not placed on the map here: the free address service forbids bulk use. Each home is
    # placed when its photos are taken on site or when it is published.
    db.add_all(Property(landlord_id=user.id, by_agency=True, status="draft", **home.model_dump()) for _, home in homes)
    await db.commit()
    return {"added": len(homes)}
