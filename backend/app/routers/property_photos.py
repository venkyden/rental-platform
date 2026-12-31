"""The owner removes or reorders a listing's photos. Adding one goes through the phone link."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.property import Property, PropertyMedia
from app.models.user import User
from app.routers.auth import get_current_user
from app.services.listing_closure import room_is_taken
from app.services.storage import storage

router = APIRouter(prefix="/properties", tags=["Properties"])


class PhotoOrder(BaseModel):
    order: list[str] = Field(..., max_length=500)


def _url(photo) -> str | None:
    return photo.get("url") if isinstance(photo, dict) else photo


async def _own_listing(db: AsyncSession, property_id: UUID, user: User) -> Property:
    """Locked, like the phone's upload, so neither overwrites the other's photo list."""
    listing = await db.scalar(select(Property).where(Property.id == property_id).with_for_update())
    if listing is None or listing.status == "deleted":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Property not found")
    if listing.landlord_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only change your own photos")
    return listing


async def _save(db: AsyncSession, listing: Property, photos: list) -> dict:
    listing.photos = [{**p, "order": i} if isinstance(p, dict) else p for i, p in enumerate(photos)]
    await db.commit()
    return {"photos": listing.photos}


@router.put("/{property_id}/photos")
async def order_photos(property_id: UUID, body: PhotoOrder, user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db)):
    listing = await _own_listing(db, property_id, user)
    place = {url: i for i, url in enumerate(body.order)}
    # The sort is stable: photos the page didn't know about stay last, in order.
    return await _save(db, listing, sorted(listing.photos or [], key=lambda p: place.get(_url(p), len(place))))


@router.delete("/{property_id}/photos")
async def remove_photo(property_id: UUID, url: str = Query(...), user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db)):
    listing = await _own_listing(db, property_id, user)
    media = (await db.scalars(select(PropertyMedia).where(PropertyMedia.property_id == property_id))).all()
    gone = [m for m in media if m.file_url == url]
    if not gone:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Photo not found")
    # Publishing asks for a photo of each room to let; a published listing keeps to it.
    left = {m.room_index for m in media if m.file_url != url}
    rooms = [i for i, room in enumerate(listing.room_details or []) if not room_is_taken(room)]
    if listing.status == "active" and (not left or (gone[0].room_index in rooms and gone[0].room_index not in left)):
        raise HTTPException(status.HTTP_409_CONFLICT, "last_photo_of_published_listing")

    await db.execute(delete(PropertyMedia).where(PropertyMedia.id.in_([m.id for m in gone])))
    result = await _save(db, listing, [p for p in listing.photos or [] if _url(p) != url])
    folder = f"properties/{property_id}/"
    if folder in url:
        await storage.purge_object(folder + url.split(folder, 1)[1].split("?")[0], "listing_photo")
    return result
