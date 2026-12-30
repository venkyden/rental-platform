"""
The move-in and move-out inventory of a signed lease. Either party fills it in, both
read the same file and each signs from their own account (inventory_signing.py).
"""

import asyncio
import logging
from io import BytesIO
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.inventory import Inventory, InventoryItem, InventoryStatus, InventoryType
from app.models.inventory_schemas import Details, Save, Start
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.auth import get_current_user
from app.services import esign
from app.services.inventory_catalogue import PARTS, starting_items, word
from app.services.official_lease import address_of
from app.services.storage import StorageUnavailableError, storage
from app.utils.images import small_jpeg

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/inventory", tags=["Inventory"])

MAX_PHOTOS = 40
MAX_PHOTO_BYTES = 20 * 1024 * 1024
_one_photo_at_a_time = asyncio.Semaphore(1)  # each one decoded takes a good share of the memory
SIGNED_LEASE = ("signed", "active")


async def load(db: AsyncSession, inventory_id: UUID, user: User, lock: bool = False) -> tuple[Inventory, str]:
    """The report and which party is asking. Someone else's looks like one that doesn't exist."""
    query = select(Inventory).where(Inventory.id == inventory_id).options(
        selectinload(Inventory.items),
        selectinload(Inventory.lease).options(
            selectinload(Lease.property), selectinload(Lease.landlord), selectinload(Lease.tenant)),
    ).execution_options(populate_existing=True)
    report = await db.scalar(query.with_for_update(of=Inventory) if lock else query)
    party = esign.party_of(user, report.lease) if report else None
    if party is None:
        raise HTTPException(status_code=404, detail="inventory_not_found")
    return report, party


async def _load_open(db: AsyncSession, inventory_id: UUID, user: User) -> Inventory:
    report, _ = await load(db, inventory_id, user, lock=True)
    if report.document_hash or report.status != InventoryStatus.DRAFT:
        raise HTTPException(status_code=409, detail="inventory_locked")
    return report


async def shown_again(db: AsyncSession, inventory_id: UUID, user: User) -> dict:
    """The report after a change. A notification that failed has expired everything read before it."""
    await db.refresh(user)
    return await shown(db, *await load(db, inventory_id, user))


async def move_in_of(db: AsyncSession, report: Inventory) -> Inventory | None:
    """The move-in report this one was started from. One signed later isn't what it was written against."""
    if not any(item.entry_item_id for item in report.items):
        return None
    return await _signed_move_in(db, report.lease_id)


async def _signed_move_in(db: AsyncSession, lease_id: UUID) -> Inventory | None:
    return await db.scalar(
        select(Inventory).options(selectinload(Inventory.items)).where(
            Inventory.lease_id == lease_id, Inventory.type == InventoryType.MOVE_IN,
            Inventory.status == InventoryStatus.COMPLETED).order_by(Inventory.completed_at.desc()).limit(1))


def _summary(report: Inventory) -> dict:
    signed = [party for party in ("landlord", "tenant") if getattr(report, f"signature_{party}")]
    return {"id": report.id, "type": report.type, "status": report.status, "ready": bool(report.document_hash),
            "signed_parties": signed, "completed_at": f"{report.completed_at.isoformat()}Z" if report.completed_at else None}


async def shown(db: AsyncSession, report: Inventory, party: str) -> dict:
    entry = await move_in_of(db, report)
    before = {item.id: item for item in entry.items} if entry else {}
    names = {text for item in report.items for text in (item.category or "", item.name)}

    def line(item: InventoryItem) -> dict:
        first = before.get(item.entry_item_id)
        return {"id": item.id, "room": item.category or "", "name": item.name, "condition": item.condition,
                "quantity": item.quantity, "notes": item.notes or "",
                "photos": [photo["id"] for photo in item.photos or [] if isinstance(photo, dict)],
                "countable": item.name not in PARTS,
                "entry": {"condition": first.condition, "quantity": first.quantity, "notes": first.notes or ""}
                if first else None}

    return {
        **_summary(report), "lease_id": report.lease_id, "version": report.version, "your_party": party,
        "address": address_of(report.lease.property),
        "names": {"landlord": report.lease.landlord.full_name,
                  "tenant": report.lease.tenant.full_name if report.lease.tenant else None},
        "details": Details(**(report.details or {})).model_dump(mode="json"),
        "entry_details": Details(**(entry.details or {})).model_dump(mode="json") if entry else None,
        "items": [line(item) for item in report.items],
        "words": {text: dict(zip(("fr", "en"), word(text))) for text in names},
        "additions": report.additions or [],
    }


@router.get("/lease/{lease_id}")
async def reports_of_lease(lease_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    lease = await db.scalar(select(Lease).where(Lease.id == lease_id).options(selectinload(Lease.property)))
    if lease is None or esign.party_of(user, lease) is None:
        raise HTTPException(status_code=404, detail="Lease not found")
    reports = await db.scalars(select(Inventory).where(Inventory.lease_id == lease_id).order_by(Inventory.date))
    return {"address": address_of(lease.property), "lease_signed": lease.status in SIGNED_LEASE,
            "inventories": [_summary(report) for report in reports]}


@router.post("/", status_code=201)
async def start(body: Start, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """One report of each kind for a lease: starting it again opens the one there is."""
    lease = await db.scalar(select(Lease).where(Lease.id == body.lease_id).with_for_update(of=Lease))
    if lease is None or esign.party_of(user, lease) is None:
        raise HTTPException(status_code=404, detail="Lease not found")
    found = await db.scalar(select(Inventory.id).where(
        Inventory.lease_id == lease.id, Inventory.type == body.type).limit(1))
    if found:
        return {"id": found}
    if lease.status not in SIGNED_LEASE:
        raise HTTPException(status_code=409, detail="inventory_lease_not_signed")

    await db.refresh(lease, ["property"])
    report = Inventory(id=uuid4(), lease_id=lease.id, type=body.type, status=InventoryStatus.DRAFT)
    entry = await _signed_move_in(db, lease.id) if body.type == InventoryType.MOVE_OUT else None
    if body.type == InventoryType.MOVE_OUT and entry is None and not body.without_move_in and await db.scalar(
            select(Inventory.id).where(Inventory.lease_id == lease.id, Inventory.type == InventoryType.MOVE_IN).limit(1)):
        raise HTTPException(status_code=409, detail="inventory_move_in_open")
    if entry:
        known = Details(**(entry.details or {}))
        details = Details(
            landlord_address=known.landlord_address, entry_date=known.visit_date, no_meters=known.no_meters,
            meters=[meter.model_copy(update={"reading": ""}) for meter in known.meters],
            keys=[key.model_copy(update={"count": None}) for key in known.keys])
        items = [InventoryItem(category=item.category, name=item.name, entry_item_id=item.id) for item in entry.items]
    else:
        answers = (lease.terms or {}).get("answers") or {}
        details = Details(landlord_address=str(answers.get("landlord_address") or "")[:300])
        items = [InventoryItem(category=room, name=name) for room, name in starting_items(lease.property)]
    for position, item in enumerate(items):
        item.id, item.position, item.photos = uuid4(), position, []
    report.details, report.items = details.model_dump(mode="json"), items
    db.add(report)
    await db.commit()
    return {"id": report.id}


@router.get("/{inventory_id}")
async def read(inventory_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    report, party = await load(db, inventory_id, user)
    return await shown(db, report, party)


@router.put("/{inventory_id}")
async def save(inventory_id: UUID, body: Save, user: User = Depends(get_current_user),
               db: AsyncSession = Depends(get_db)):
    """The whole form at once. Photos have their own addresses and stay with their line."""
    report = await _load_open(db, inventory_id, user)
    if body.version != report.version:
        raise HTTPException(status_code=409, detail="inventory_changed")
    if len({item.id for item in body.items}) != len(body.items):
        raise HTTPException(status_code=422, detail="inventory_same_line_twice")

    old = {item.id: item for item in report.items}
    kept = {item.id for item in body.items}
    if any(item.entry_item_id and item.id not in kept for item in report.items):
        raise HTTPException(status_code=409, detail="inventory_entry_line")  # say "missing" instead
    dropped = [photo for item in report.items if item.id not in kept for photo in item.photos or []]
    lines = []
    for position, sent in enumerate(body.items):
        line = old.get(sent.id) or InventoryItem(id=sent.id, photos=[])
        if not line.entry_item_id:  # what the move-in report named keeps its name
            line.category, line.name = sent.room, sent.name
        line.condition, line.quantity, line.notes, line.position = sent.condition, sent.quantity, sent.notes, position
        lines.append(line)
    report.items = lines
    report.details = body.details.model_dump(mode="json")
    report.version += 1
    version = report.version
    try:
        await db.commit()
    except IntegrityError as error:  # an id that belongs to another report
        await db.rollback()
        raise HTTPException(status_code=409, detail="inventory_changed") from error
    await _forget(dropped)
    return {"version": version}


async def _forget(photos: list) -> None:
    for photo in photos:
        if isinstance(photo, dict):
            await storage.purge_object(photo["storage_key"], "inventory_photo")


def _line(report: Inventory, item_id: UUID) -> InventoryItem:
    line = next((item for item in report.items if item.id == item_id), None)
    if line is None:
        raise HTTPException(status_code=404, detail="inventory_line_not_found")
    return line


@router.post("/{inventory_id}/items/{item_id}/photos", status_code=201)
@limiter.limit("200/hour")
async def add_photo(inventory_id: UUID, item_id: UUID, request: Request,  # noqa: ARG001 (consumed by @limiter)
                    file: UploadFile = File(...), user: User = Depends(get_current_user),
                    db: AsyncSession = Depends(get_db)):
    if file.size is not None and file.size > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=413, detail="photo_too_heavy")
    _line(await _load_open(db, inventory_id, user), item_id)
    await db.commit()  # don't hold the report while the picture is read and stored
    try:
        async with _one_photo_at_a_time:
            picture = await asyncio.to_thread(small_jpeg, await file.read())
    except ValueError as error:
        raise HTTPException(status_code=400, detail="unreadable_photo") from error
    try:
        stored = await storage.upload_file(BytesIO(picture), filename="photo.jpg", content_type="image/jpeg",
                                           folder=f"inventories/{inventory_id}")
    except Exception as error:
        logger.exception("Inventory photo storage failed")
        raise HTTPException(status_code=503, detail="photo_not_saved") from error

    photo = {"id": uuid4().hex, "storage_key": stored["key"]}
    try:
        report = await _load_open(db, inventory_id, user)
        line = _line(report, item_id)
        if sum(len(item.photos or []) for item in report.items) >= MAX_PHOTOS:
            raise HTTPException(status_code=409, detail="too_many_photos")
        line.photos = [*(line.photos or []), photo]
        await db.commit()
    except Exception:
        await _forget([photo])
        raise
    return {"id": photo["id"]}


@router.delete("/{inventory_id}/photos/{photo_id}", status_code=204)
async def delete_photo(inventory_id: UUID, photo_id: str, user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db)):
    report = await _load_open(db, inventory_id, user)
    gone = []
    for item in report.items:
        found = [photo for photo in item.photos or [] if isinstance(photo, dict) and photo["id"] == photo_id]
        if found:
            gone += found
            item.photos = [photo for photo in item.photos if photo not in found]
    await db.commit()
    await _forget(gone)


async def stored(key: str) -> bytes:
    """A photo or the signed file, or why it can't be had right now."""
    try:
        content = await storage.download_file(key)
    except StorageUnavailableError as error:
        raise HTTPException(status_code=503, detail="file_unavailable") from error
    if content is None:
        logger.error("Inventory file missing from storage")
        raise HTTPException(status_code=409, detail="file_missing")
    return content


@router.get("/{inventory_id}/photos/{photo_id}")
async def read_photo(inventory_id: UUID, photo_id: str, user: User = Depends(get_current_user),
                     db: AsyncSession = Depends(get_db)):
    report, _ = await load(db, inventory_id, user)
    key = next((photo["storage_key"] for item in report.items for photo in item.photos or []
                if isinstance(photo, dict) and photo["id"] == photo_id), None)
    if key is None:
        raise HTTPException(status_code=404, detail="photo_not_found")
    return Response(await stored(key), media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})
