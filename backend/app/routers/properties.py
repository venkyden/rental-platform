"""
Property listing API endpoints.
"""

import os
import secrets
import logging
from datetime import timedelta
from app.core.timeutils import naive_utcnow
from decimal import Decimal
from typing import List, Optional, cast
from uuid import UUID

from fastapi import (APIRouter, Depends, File, Form, HTTPException, Query, Request,
                     UploadFile, status)
from sqlalchemy import and_
from sqlalchemy import delete as sql_delete
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified
from pydantic import BaseModel

from app.core.database import get_db
from app.models.property import Property, PropertyMedia, PropertyMediaSession, SavedProperty
from app.models.property_schemas import (MediaSessionCreate,
                                         MediaSessionResponse,
                                         MediaUploadMetadata, PropertyCreate,
                                         PropertyResponse, PropertyUpdate,
                                         PropertyMatchResponse, DescriptionGenerationRequest)
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.services import listing_closure
from app.services.storage import storage
from app.services.walkthrough_catalogue import (bedroom_count, clean_flatmates,
                                               clean_space_answers, furnished_gaps,
                                               merge_space)
from app.routers.auth import get_current_user, get_current_user_optional
from app.services.listing_privacy import given_name, streets_open_to, without_street
from app.utils.location import geocode_address

# Rate limiting
from app.core.rate_limit import limiter


class PublishRequest(BaseModel):
    acknowledge_dpe_warning: bool = False

router = APIRouter(prefix="/properties", tags=["Properties"])
logger = logging.getLogger(__name__)

# Upload directory
UPLOAD_DIR = os.environ.get("UPLOAD_DIR_PROPS", "uploads/properties")
try:
    os.makedirs(UPLOAD_DIR, exist_ok=True)
except PermissionError:
    pass


def calculate_distance(
    lat1: Decimal, lon1: Decimal, lat2: Decimal, lon2: Decimal
) -> float:
    """Calculate distance between two GPS coordinates in meters (Haversine formula)"""
    from math import asin, cos, radians, sin, sqrt

    flat1, flon1, flat2, flon2 = map(float, [lat1, lon1, lat2, lon2])

    # Convert to radians
    flat1, flon1, flat2, flon2 = map(radians, [flat1, flon1, flat2, flon2])

    # Haversine formula
    dlat = flat2 - flat1
    dlon = flon2 - flon1
    a = sin(dlat / 2) ** 2 + cos(flat1) * cos(flat2) * sin(dlon / 2) ** 2
    c = 2 * asin(sqrt(a))
    r = 6371000  # Earth radius in meters

    return c * r


def _assess_energy(listing: Property):
    from datetime import date
    from app.services.dpe_compliance import assess_dpe

    record = cast(dict, listing.ownership_data or {})
    return assess_dpe(
        self_typed_class=cast(Optional[str], listing.dpe_rating),
        ademe_class=record.get("dpe_class"),
        assurance=record.get("dpe_assurance"),
        expired=record.get("dpe_expired"),
        today=date.today(),
    )


def _refuse_unrentable_class(assessment) -> None:
    """No new lease can be signed on these homes, so they aren't advertised either
    (founder decision, 30 Dec 2026)."""
    for warning in assessment.warnings:
        if warning.code == "DECENCE_PROHIBITED":
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={
                "code": "dpe_class_not_rentable", "en": warning.en, "fr": warning.fr})


def _plain(text: Optional[str]) -> str:
    return " ".join((text or "").split()).casefold()


async def _place_on_map(listing: Property) -> None:
    """Look the address up here rather than trust the page: photos are marked as
    taken at the home by comparing them with this position."""
    position = await geocode_address(
        listing.address_line1, listing.city, listing.postal_code, listing.country or "France")
    listing.latitude, listing.longitude = position or (None, None)


async def _forget_where_photos_were_taken(db: AsyncSession, listing: Property) -> None:
    """The "taken on site" marks and open phone links were for the previous address."""
    await db.execute(update(PropertyMedia).where(PropertyMedia.property_id == listing.id)
                     .values(verification_status="pending_review", verified_at=None))
    await db.execute(update(PropertyMediaSession).where(PropertyMediaSession.property_id == listing.id).values(
        target_address=f"{listing.address_line1}, {listing.city} {listing.postal_code}",
        target_latitude=listing.latitude, target_longitude=listing.longitude,
        location_verified=False, location_verified_at=None))
    if isinstance(listing.photos, list):
        listing.photos = [{**p, "gps_verified": False} if isinstance(p, dict) else p for p in listing.photos]


@router.post("", response_model=PropertyResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def create_property(
    request: Request,
    property_data: PropertyCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new property listing"""

    # Only landlords and property managers can create properties
    if current_user.role not in ["landlord", "property_manager", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only landlords or managers can create properties",
        )

    # Create property
    new_property = Property(landlord_id=current_user.id, **property_data.model_dump())
    await _place_on_map(new_property)

    db.add(new_property)
    await db.commit()
    await db.refresh(new_property)

    return new_property


@router.post("/generate-description", response_model=dict)
@limiter.limit("5/minute")
async def generate_property_description(
    request: Request,
    payload: DescriptionGenerationRequest,
    current_user: User = Depends(get_current_user),
):
    """Generate a property description using Gemini based on property parameters.

    Falls back to a template-based description if Gemini is not configured or
    if the API call fails (quota exceeded, network error, etc.).
    """
    from app.core.config import settings

    def _build_fallback_description() -> str:
        """Template-based description when Gemini is unavailable."""
        is_fr = payload.language == "fr"
        city = payload.city or ("la ville" if is_fr else "the city")
        prop_type = payload.property_type or ("bien" if is_fr else "property")
        sqm = payload.size_sqm or ""
        beds = payload.bedrooms or 0

        if is_fr:
            desc = f"Magnifique {prop_type} situé au coeur de {city}. "
            desc += f"Cette propriété spacieuse de {sqm}m² " if sqm else "Cette superbe propriété "
            desc += f"comprend {beds} chambre(s) et des équipements modernes. "
            if payload.monthly_rent:
                desc += f"Disponible pour un loyer mensuel de {payload.monthly_rent} EUR. "
            if payload.address:
                desc += f"Idéalement situé à {payload.address}. "
            if payload.amenities:
                desc += f"Équipements inclus: {', '.join(payload.amenities)}. "
            desc += "Idéal pour ceux qui recherchent le confort et la commodité."
        else:
            desc = f"Magnificent {prop_type} located in the heart of {city}. "
            desc += f"This spacious {sqm}m² property " if sqm else "This beautiful property "
            desc += f"features {beds} bedroom(s) and modern amenities. "
            if payload.monthly_rent:
                desc += f"Available for a monthly rent of {payload.monthly_rent} EUR. "
            if payload.address:
                desc += f"Ideally located at {payload.address}. "
            if payload.amenities:
                desc += f"Included amenities: {', '.join(payload.amenities)}. "
            desc += "Ideal for those seeking comfort and convenience."
        return desc

    if not settings.GEMINI_API_KEY:
        return {"description": _build_fallback_description()}

    try:
        from google import genai

        client = genai.Client(api_key=settings.GEMINI_API_KEY)

        lang_name = "French" if payload.language == "fr" else "English"

        prompt = (
            f"Write a beautiful, engaging, professional real estate rental listing description in {lang_name} "
            f"for a {payload.property_type}. "
        )
        if payload.address or payload.city:
            prompt += f"Location: {payload.address or ''}, {payload.city or ''}"
            if payload.postal_code:
                prompt += f" ({payload.postal_code})"
            if payload.country:
                prompt += f", {payload.country}"
            prompt += ". "
        if payload.size_sqm:
            prompt += f"Size: {payload.size_sqm} m². "
        if payload.bedrooms:
            prompt += f"Bedrooms: {payload.bedrooms}. "
        if payload.rooms_count:
            prompt += f"Total Rooms: {payload.rooms_count}. "
        if payload.bathrooms:
            prompt += f"Bathrooms: {payload.bathrooms}. "
        if payload.furnished is not None:
            prompt += f"Furnished: {'Yes' if payload.furnished else 'No'}. "
        if payload.monthly_rent:
            prompt += f"Monthly rent: {payload.monthly_rent} EUR. "
        if payload.amenities:
            prompt += f"Amenities: {', '.join(payload.amenities)}. "
        if payload.custom_amenities:
            prompt += f"Custom Amenities: {', '.join(payload.custom_amenities)}. "
        if payload.public_transport:
            prompt += f"Nearby Public Transport: {', '.join(payload.public_transport)}. "
        if payload.nearby_landmarks:
            prompt += f"Nearby Landmarks: {', '.join(payload.nearby_landmarks)}. "

        prompt += (
            f"\nMake the description appealing to potential tenants, highlight convenience, and structure it with brief paragraphs or bullet points. "
            f"Write the entire description ONLY in {lang_name}. Do not include any translation or notes. "
            f"Return ONLY the description text, do not include any other markdown formatting wrapper (e.g. do not wrap in backticks or markdown code block) or conversational intro/outro."
        )

        response = None
        for model_name in settings.GEMINI_MODEL_CANDIDATES:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=[prompt],  # type: ignore
                )
                break
            except Exception as model_err:
                if "404" in str(model_err) or "NOT_FOUND" in str(model_err):
                    logger.warning(f"Model {model_name} not found for generate-description, trying next model...")
                    continue
                raise

        if response is None:
            logger.error("Gemini generate-description: all model candidates failed, using fallback")
            return {"description": _build_fallback_description()}

        return {"description": (response.text or "").strip()}

    except Exception as e:
        # Log the real error for debugging but degrade gracefully — never 500 the user
        logger.error(f"Gemini generate-description failed, using fallback: {e}", exc_info=True)
        return {"description": _build_fallback_description()}




def _clean_query_params(request: Request) -> dict:
    """Query params with NUL bytes stripped.

    Postgres rejects \\x00 inside text, so an unsanitised NUL reaching any string
    filter (city ILIKE, property_type ==) surfaces as a 500 DBAPIError on a public
    endpoint — reachable by anyone crafting a URL.
    """
    return {k: v.replace("\x00", "") for k, v in request.query_params.items()}


def _lookup_code(value: Optional[str]) -> str:
    """A user-supplied code, safe to compare against a text column.

    Same NUL-byte problem as the query filters, but reached through the capture
    routes (path param, and the upload query param). Both are public and
    unauthenticated, so a crafted code returned a 500 DBAPIError instead of 404.
    Generated verification codes never contain NUL, so stripping cannot create
    a false match.
    """
    return (value or "").replace("\x00", "")


def _pagination(params: dict) -> tuple[int, int]:
    """skip/limit parsed defensively.

    A negative OFFSET is a Postgres error (500), not an empty page, and an
    unbounded LIMIT is a free amplification lever — both clamped here.
    """
    try:
        skip_val = max(0, int(params.get("skip") or 0))
        limit_val = min(max(1, int(params.get("limit") or 20)), 200)
    except (ValueError, TypeError):
        skip_val, limit_val = 0, 20
    return skip_val, limit_val


def _rooms_for_capture(room_details) -> Optional[list]:
    """Room list for the capture-page selector: index + surface only — no
    hardcoded label text, so the capture page can localize it (FR/EN)."""
    if not room_details:
        return None
    rooms = []
    for i, room in enumerate(room_details):
        surface = None
        if isinstance(room, dict):
            surface = room.get("surface") or room.get("surface_sqm") or room.get("size_sqm")
        rooms.append({"index": i, "surface": surface})
    return rooms


def _apply_walkthrough(property_obj, spaces: Optional[dict], flatmates, flatmates_sent: bool) -> None:
    """Check walk-through answers against the catalogue, date them and set them on the
    listing. ``spaces`` is ``{space_key: {item_key: state}}``; each space sent replaces
    that space's answers. Raises 422 naming the first thing that is wrong."""
    now = naive_utcnow().isoformat(timespec="seconds") + "Z"
    try:
        if spaces is not None:
            if not isinstance(spaces, dict):
                raise ValueError("Answers must be an object")
            bedrooms = bedroom_count(property_obj.room_details)
            merged = property_obj.walkthrough_answers
            for space_key, answers in spaces.items():
                merged = merge_space(merged, space_key, clean_space_answers(space_key, answers, bedrooms), now)
            property_obj.walkthrough_answers = merged or None
            flag_modified(property_obj, "walkthrough_answers")
        if flatmates_sent:
            if not property_obj.is_colocation:
                raise ValueError("A household card is only for a shared home")
            property_obj.flatmates = clean_flatmates(flatmates, now)
            flag_modified(property_obj, "flatmates")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


def _refresh_furnished(property_obj) -> None:
    """Keep ``furnished_incomplete`` in step with the owner's answers and the furnished flag."""
    gaps = furnished_gaps(property_obj.walkthrough_answers, bedroom_count(property_obj.room_details))
    property_obj.furnished_incomplete = bool(property_obj.furnished) and bool(gaps["missing"])


def _landlord_trust_fields(landlord) -> dict:
    """First name + identity flag for the listing trust line. Never exposes full name."""
    if landlord is None:
        return {"landlord_first_name": None, "landlord_identity_verified": False}
    return {
        "landlord_first_name": given_name(landlord),
        "landlord_identity_verified": bool(landlord.identity_verified),
    }


def _bounded_int(value, low: int, high: int) -> Optional[int]:
    """int(value) when it parses and sits in [low, high]; otherwise None."""
    try:
        number = int(str(value))
    except (ValueError, TypeError):
        return None
    return number if low <= number <= high else None


def _parse_iso_date(value):
    """A YYYY-MM-DD date, or None for anything else (other ISO forms included)."""
    import re
    from datetime import date

    text_value = str(value)
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text_value):
        return None
    try:
        return date.fromisoformat(text_value)
    except ValueError:
        return None


def _apply_property_filters(
    query,
    params: dict,
    amenities: List[str],
    default_sort_col,
    current_user: Optional[User] = None,
):
    city = params.get("city")
    min_rent = params.get("min_rent")
    max_rent = params.get("max_rent")
    bedrooms = params.get("bedrooms")
    rooms_count = params.get("rooms_count")
    rooms_count_min = params.get("rooms_count_min")
    property_type = params.get("property_type")
    furnished = params.get("furnished")
    caf_eligible = params.get("caf_eligible")
    landlord_id = params.get("landlord_id")
    sort_by = params.get("sort_by", "created_at")
    order_direction = params.get("order_direction", "desc")
    verified_only = params.get("verified_only")
    
    # Secure Status Filtering
    requested_status = params.get("status", "active")
    if not current_user or current_user.role not in ["landlord", "property_manager", "admin"]:
        query = query.where(Property.status == "active")
    else:
        # Landlords/PMs can only view non-active properties if they are explicitly querying their own
        if landlord_id and str(current_user.id) == str(landlord_id):
            if requested_status != "all":
                query = query.where(Property.status == requested_status)
            else:
                # If "all", exclude deleted
                query = query.where(Property.status != "deleted")
        else:
            query = query.where(Property.status == "active")

    if city and city.strip():
        city_term = city.strip()
        from sqlalchemy import or_
        # Not the street: a match would confirm an address the listing keeps private.
        query = query.where(
            or_(
                Property.city.ilike(f"%{city_term}%"),
                Property.postal_code.ilike(f"%{city_term}%"),
            )
        )
    
    # Parse numeric/bool params
    try:
        min_rent_val = float(min_rent) if min_rent and min_rent != "" else None
        max_rent_val = float(max_rent) if max_rent and max_rent != "" else None
    except (ValueError, TypeError):
        min_rent_val = max_rent_val = None

    if min_rent_val is not None or max_rent_val is not None:
        from decimal import Decimal
        from sqlalchemy import case, func

        min_rent_dec = Decimal(str(min_rent_val)) if min_rent_val is not None else None
        max_rent_dec = Decimal(str(max_rent_val)) if max_rent_val is not None else None

        total_rent = Property.monthly_rent + case(
            (Property.charges_included == True, Decimal("0")),
            else_=func.coalesce(Property.charges, Decimal("0")),
        )
        if min_rent_dec is not None:
            query = query.where(total_rent >= min_rent_dec)
        if max_rent_dec is not None:
            query = query.where(total_rent <= max_rent_dec)

    # Lenient numeric filters: a malformed or out-of-range value is ignored rather
    # than returning 422 on a public endpoint, and can never overflow a column type.
    from sqlalchemy import func as _func, or_ as _or

    bedrooms_min = _bounded_int(bedrooms, 0, 50)
    if bedrooms_min is not None:
        query = query.where(Property.bedrooms >= bedrooms_min)

    rooms_exact = _bounded_int(rooms_count, 0, 50)
    if rooms_exact is not None:
        query = query.where(Property.rooms_count == rooms_exact)

    rooms_min = _bounded_int(rooms_count_min, 0, 50)
    if rooms_min is not None:
        query = query.where(Property.rooms_count >= rooms_min)

    bathrooms_min = _bounded_int(params.get("bathrooms_min"), 1, 20)
    if bathrooms_min is not None:
        # A listing with no bathroom count is shown as having one (PropertyDetailClient),
        # so it is treated as one here too instead of being dropped.
        query = query.where(_func.coalesce(Property.bathrooms, 1) >= bathrooms_min)

    min_duration = _bounded_int(params.get("min_duration_months"), 1, 36)
    if min_duration is not None:
        # NULL lease_duration_months means the landlord is flexible.
        query = query.where(
            _or(Property.lease_duration_months.is_(None), Property.lease_duration_months >= min_duration)
        )

    available_by = _parse_iso_date(params.get("available_by"))
    if available_by is not None:
        query = query.where(_or(Property.available_from.is_(None), Property.available_from <= available_by))

    if property_type and property_type.strip():
        from sqlalchemy import func
        query = query.where(func.lower(Property.property_type) == property_type.strip().lower())

    if furnished and furnished != "":
        val = furnished.lower() == "true" if isinstance(furnished, str) else bool(furnished)
        query = query.where(Property.furnished == val)
        if val:
            # Not shown as furnished while the owner has marked a required item missing.
            query = query.where(Property.furnished_incomplete.is_(False))

    if caf_eligible and caf_eligible != "":
        val = caf_eligible.lower() == "true" if isinstance(caf_eligible, str) else bool(caf_eligible)
        query = query.where(Property.caf_eligible == val)

    # `is_colocation` (WP2) is the authoritative signal. The rest of this OR is a
    # legacy-data fallback for rows created before that flag existed — narrowed to
    # actual colocation markers. `room_details.isnot(None)` was dropped from this
    # OR (added in 62151d4): Step4Layout populates room_details for EVERY
    # multi-bedroom property regardless of colocation status, so it was matching
    # ordinary furnished T3s as "colocation" — is_colocation replaces its intent
    # without the false positives.
    colocation = params.get("colocation")
    if colocation and colocation != "":
        val = colocation.lower() in ("true", "1") if isinstance(colocation, str) else bool(colocation)
        if val:
            from sqlalchemy import or_, func, String
            query = query.where(
                or_(
                    Property.is_colocation == True,
                    func.lower(Property.property_type).in_(["room", "colocation", "chambre"]),
                    Property.amenities.cast(String).ilike("%colocation%"),
                    Property.amenities.cast(String).ilike("%coloc%"),
                    Property.title.ilike("%colocation%"),
                    Property.title.ilike("%coloc%"),
                    Property.description.ilike("%colocation%"),
                )
            )

    if amenities:
        from sqlalchemy import or_, func, String
        for amenity in amenities:
            if amenity == "colocation":
                query = query.where(
                    or_(
                        Property.is_colocation == True,
                        func.lower(Property.property_type).in_(["room", "colocation", "chambre"]),
                        Property.amenities.cast(String).ilike("%colocation%"),
                        Property.amenities.cast(String).ilike("%coloc%"),
                        Property.title.ilike("%colocation%"),
                        Property.title.ilike("%coloc%"),
                        Property.description.ilike("%colocation%"),
                    )
                )
            else:
                query = query.where(Property.amenities.contains([amenity]))

    is_colocation_param = params.get("is_colocation")
    if is_colocation_param and is_colocation_param != "":
        val = (
            is_colocation_param.lower() in ("true", "1")
            if isinstance(is_colocation_param, str)
            else bool(is_colocation_param)
        )
        if val:
            query = query.where(Property.is_colocation == True)

    if verified_only:
        query = query.where(Property.ownership_verified == True)

    if landlord_id:
        try:
            query = query.where(Property.landlord_id == UUID(landlord_id))
        except (ValueError, TypeError):
            pass

    # Sorting — SECURITY: allowlist to prevent column enumeration
    ALLOWED_SORT_FIELDS = ['created_at', 'monthly_rent', 'size_sqm', 'views_count', 'published_at', 'bedrooms']
    if sort_by and sort_by in ALLOWED_SORT_FIELDS and hasattr(Property, sort_by):
        col = getattr(Property, sort_by)
        if order_direction == "desc":
            query = query.order_by(col.desc())
        else:
            query = query.order_by(col.asc())
    else:
        query = query.order_by(default_sort_col)

    return query


@router.get("/wishlist", response_model=List[PropertyResponse])
async def list_saved_properties(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """List all properties saved by the current user"""
    logger.info(f"Wishlist request received for user: {current_user.id if current_user else 'None'}")
    if not current_user:
        return []
    
    # Extract params from request
    params = _clean_query_params(request)
    amenities = [a.replace("\x00", "") for a in request.query_params.getlist("amenities")]

    query = (
        select(Property)
        .join(SavedProperty, SavedProperty.property_id == Property.id)
        .where(SavedProperty.user_id == current_user.id)
    )

    query = _apply_property_filters(
        query=query,
        params=params,
        amenities=amenities,
        default_sort_col=SavedProperty.created_at.desc(),
        current_user=current_user,
    )

    # Pagination
    skip_val, limit_val = _pagination(params)

    query = query.offset(skip_val).limit(limit_val)
    result = await db.execute(query)
    properties = result.scalars().all()
    
    response = []
    for prop in properties:
        prop_dict = without_street(PropertyResponse.model_validate(prop).model_dump())
        prop_dict["is_saved"] = True
        response.append(prop_dict)
        
    return response


@router.get("/recommendations", response_model=List[PropertyMatchResponse], deprecated=True)
async def get_recommendations(
    limit: int = 10,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Deprecated — always returns empty list.

    Personalized counterparty recommendation is entremise under Loi Hoguet;
    Roomivo operates without carte professionnelle and must never perform it.
    Stub retained so existing clients don't break.
    """
    return []


@router.get("", response_model=List[PropertyResponse])
@limiter.limit("60/minute")
async def list_properties(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """List properties with filters and sorting using direct request parameter access"""
    # Extract params from request
    params = _clean_query_params(request)
    amenities = [a.replace("\x00", "") for a in request.query_params.getlist("amenities")]

    from sqlalchemy.orm import selectinload
    query = select(Property).options(selectinload(Property.landlord))
    query = _apply_property_filters(
        query=query,
        params=params,
        amenities=amenities,
        default_sort_col=Property.created_at.desc(),
        current_user=current_user,
    )

    # Pagination — enforce a hard server-side maximum to prevent abuse
    skip_val, limit_val = _pagination(params)

    query = query.offset(skip_val).limit(limit_val)
    result = await db.execute(query)
    properties = result.scalars().all()
    
    response = []

    # Batch-fetch saved property IDs for the current user
    saved_property_ids = set()
    if current_user:
        saved_result = await db.execute(
            select(SavedProperty.property_id).where(
                SavedProperty.user_id == current_user.id
            )
        )
        saved_property_ids = {row[0] for row in saved_result.all()}

    for prop in properties:
        prop_dict = PropertyResponse.model_validate(prop).model_dump()
        if not current_user or prop.landlord_id != current_user.id:
            prop_dict = without_street(prop_dict)
        prop_dict["is_saved"] = prop.id in saved_property_ids
        prop_dict.update(_landlord_trust_fields(prop.landlord))
        response.append(prop_dict)
        
    return response


@router.post("/{property_id}/save", status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
async def save_property(
    request: Request,
    property_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Save a property to wishlist"""
    # Check if exists
    result = await db.execute(select(Property).where(Property.id == property_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Property not found")

    # Check if already saved
    existing = await db.execute(
        select(SavedProperty).where(
            and_(
                SavedProperty.user_id == current_user.id,
                SavedProperty.property_id == property_id
            )
        )
    )
    if existing.scalar_one_or_none():
        return {"message": "Property already saved"}

    saved = SavedProperty(user_id=current_user.id, property_id=property_id)
    db.add(saved)
    await db.commit()
    return {"message": "Property saved to wishlist"}


@router.delete("/{property_id}/save", status_code=status.HTTP_204_NO_CONTENT)
async def unsave_property(
    property_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Remove a property from wishlist"""
    await db.execute(
        sql_delete(SavedProperty).where(
            and_(
                SavedProperty.user_id == current_user.id,
                SavedProperty.property_id == property_id
            )
        )
    )
    await db.commit()
    return


async def _rents_here(db: AsyncSession, user_id: UUID, listing: Property) -> bool:
    """The tenant of a let home keeps access to its page."""
    if listing.status != "rented":
        return False
    return await db.scalar(select(Lease.id).where(
        Lease.property_id == listing.id, Lease.tenant_id == user_id, Lease.status == "signed").limit(1)) is not None


@router.get("/{property_id}", response_model=PropertyResponse)
async def get_property(
    property_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db)
):
    """Get property details"""
    # Defensive check against route priority issues
    if property_id == "saved":
        raise HTTPException(status_code=400, detail="Ambiguous route. Please use /properties/saved directly.")

    try:
        prop_uuid = UUID(property_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid property ID format")

    from sqlalchemy.orm import selectinload
    result = await db.execute(
        select(Property)
        .options(selectinload(Property.landlord))
        .where(Property.id == prop_uuid)
    )
    property_obj = result.scalar_one_or_none()

    if not property_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    # Secure visibility check for non-active properties
    if property_obj.status != "active":
        if not current_user:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this property")
        
        if (property_obj.landlord_id != current_user.id and current_user.role != "admin"
                and not await _rents_here(db, current_user.id, property_obj)):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this property")

    # SECURE CHECK: Ensure photos JSONB is in sync with PropertyMedia table
    # This is necessary because the JSONB field might be out of sync if uploads happened concurrently
    media_query = select(PropertyMedia).where(PropertyMedia.property_id == prop_uuid)
    media_result = await db.execute(media_query)
    all_media = media_result.scalars().all()

    if all_media:
        # Re-build photos array if it's out of sync (JSONB might be null or have fewer items)
        photos = cast(Optional[list], property_obj.photos)
        if not photos or len(photos) < len(all_media):
            new_photos = []
            for i, m in enumerate(all_media):
                new_photos.append({
                    "url": m.file_url,
                    "order": i,
                    "room_index": m.room_index,
                    "room_label": m.room_label,
                    "media_type": m.media_type,
                    "gps_verified": m.verification_status == "verified" and m.captured_latitude is not None,
                })
            property_obj.photos = new_photos  # type: ignore
            flag_modified(property_obj, "photos")

    # Increment view count (exclude property owner to prevent inflation)
    # Use a raw UPDATE to avoid flushing the photo sync unintentionally
    is_owner = current_user and current_user.id == property_obj.landlord_id
    if not is_owner:
        await db.execute(
            update(Property)
            .where(Property.id == prop_uuid)
            .values(views_count=Property.views_count + 1)
        )
        await db.commit()
        property_obj.views_count += 1  # type: ignore
    else:
        # If we modified photos, we need to commit
        await db.commit()

    # Any commit/flush above may have marked server-computed columns (e.g.
    # updated_at's onupdate=func.now()) as expired on this instance — refresh
    # so the sync Pydantic validation below doesn't trigger an implicit
    # lazy-load outside the async context (MissingGreenlet).
    import inspect
    ref_res = db.refresh(property_obj)
    if inspect.isawaitable(ref_res):
        await ref_res

    prop_dict = PropertyResponse.model_validate(property_obj).model_dump()
    if not is_owner and not (current_user and (
            current_user.role == "admin" or await streets_open_to(db, current_user.id, [prop_uuid]))):
        prop_dict = without_street(prop_dict)
    prop_dict.update(_landlord_trust_fields(property_obj.landlord))
    if property_obj.landlord:
        prop_dict["landlord_bio"] = property_obj.landlord.bio
        prop_dict["landlord_member_since"] = property_obj.landlord.created_at

    # Calculate is_saved
    is_saved = False
    if current_user is not None:
        saved_result = await db.execute(
            select(SavedProperty).where(
                and_(
                    SavedProperty.user_id == current_user.id,
                    SavedProperty.property_id == prop_uuid
                )
            )
        )
        if saved_result.scalar_one_or_none():
            is_saved = True
    prop_dict["is_saved"] = is_saved
    return prop_dict


@router.put("/{property_id}", response_model=PropertyResponse)
async def update_property(
    property_id: str,
    property_data: PropertyUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update property"""

    try:
        prop_uuid = UUID(property_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid property ID format")

    query = select(Property).where(Property.id == prop_uuid)
    if property_data.walkthrough_answers is not None or property_data.flatmates is not None:
        # Same lock as the capture page's save, so the two cannot overwrite each other.
        query = query.with_for_update()
    result = await db.execute(query)
    property_obj = result.scalar_one_or_none()

    if not property_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    if property_obj.landlord_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to edit this property",
        )

    # Update fields
    update_data = property_data.model_dump(exclude_unset=True)
    # Walk-through answers are checked and dated, not stored as sent; applied after the
    # other fields so the room list and flatshare flag are the updated ones.
    answers_sent = "walkthrough_answers" in update_data
    flatmates_sent = "flatmates" in update_data
    answers_in = update_data.pop("walkthrough_answers", None)
    flatmates_in = update_data.pop("flatmates", None)
    moved = any(
        _plain(update_data.get(field, getattr(property_obj, field))) != _plain(getattr(property_obj, field))
        for field in ("address_line1", "address_line2", "city", "postal_code"))
    unplaced = property_obj.latitude is None
    for field, value in update_data.items():
        setattr(property_obj, field, value)
    if moved or unplaced:
        await _place_on_map(property_obj)
        await _forget_where_photos_were_taken(db, property_obj)
    if moved:
        # The property check was for the previous address. An old stored paper's key
        # stays, so that account deletion can still erase the file.
        key = (property_obj.ownership_data or {}).get("storage_key")
        property_obj.ownership_verified = False
        property_obj.ownership_data = {"storage_key": key} if key else None
        # Written even if they look unchanged: a check may have been saved since we read them.
        flag_modified(property_obj, "ownership_verified")
        flag_modified(property_obj, "ownership_data")
    if answers_sent or flatmates_sent:
        _apply_walkthrough(
            property_obj, answers_in if answers_sent else None, flatmates_in, flatmates_sent=flatmates_sent
        )
    if not property_obj.is_colocation and property_obj.flatmates is not None:
        # The household card belongs to a shared home only.
        property_obj.flatmates = None
    _refresh_furnished(property_obj)

    # If the property is active, it must remain compliant with French law.
    if property_obj.status == "active":
        from app.services.french_compliance import validate_property_compliance
        compliance_errors = validate_property_compliance(property_obj)
        if compliance_errors:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=" ".join(compliance_errors),
            )
        _refuse_unrentable_class(_assess_energy(property_obj))

    property_obj.updated_at = naive_utcnow()  # type: ignore

    await db.commit()
    await db.refresh(property_obj)

    return property_obj


@router.delete("/{property_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_property(
    property_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete property"""

    try:
        prop_uuid = UUID(property_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid property ID format")

    result = await db.execute(select(Property).where(Property.id == prop_uuid))
    property_obj = result.scalar_one_or_none()

    if not property_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    # Check ownership
    if property_obj.landlord_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own properties",
        )

    # Use soft delete to preserve historical data (leases, applications) without cascading FK errors
    await listing_closure.lock_listing(db, prop_uuid)
    title = str(property_obj.title)
    property_obj.status = "deleted"  # type: ignore
    applicants = await listing_closure.close_applications(db, prop_uuid)
    await listing_closure.erase_media_rows(db, property_obj)
    await db.commit()

    await storage.delete_files_by_prefix(f"properties/{prop_uuid}")
    await listing_closure.tell_applicants(db, applicants, title)

    return

@router.put("/{property_id}/archive", response_model=PropertyResponse)
async def archive_property(
    property_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Archive property"""
    try:
        prop_uuid = UUID(property_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid property ID format")

    result = await db.execute(select(Property).where(Property.id == prop_uuid))
    property_obj = result.scalar_one_or_none()

    if not property_obj or property_obj.status == "deleted":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    if property_obj.landlord_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only archive your own properties",
        )

    property_obj.status = "archived"  # type: ignore
    await db.commit()
    await db.refresh(property_obj)
    
    return property_obj

@router.put("/{property_id}/unarchive", response_model=PropertyResponse)
async def unarchive_property(
    property_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Unarchive property (returns to draft)"""
    try:
        prop_uuid = UUID(property_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid property ID format")

    result = await db.execute(select(Property).where(Property.id == prop_uuid))
    property_obj = result.scalar_one_or_none()

    if not property_obj or property_obj.status == "deleted":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    if property_obj.landlord_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only unarchive your own properties",
        )

    property_obj.status = "draft"  # type: ignore
    await db.commit()
    await db.refresh(property_obj)
    
    return property_obj


@router.post("/{property_id}/publish", response_model=PropertyResponse)
@limiter.limit("10/minute")
async def publish_property(
    request: Request,
    property_id: UUID,
    payload: Optional[PublishRequest] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Publish a draft property"""

    # Get property
    from sqlalchemy.orm import selectinload
    result = await db.execute(
        select(Property)
        .options(selectinload(Property.landlord))
        .where(Property.id == property_id)
    )
    property_obj = result.scalar_one_or_none()

    if not property_obj or property_obj.status == "deleted":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    if property_obj.landlord_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to publish this property",
        )

    # A listing taken down after a report stays down until the decision is reversed.
    from app.routers.reports import listing_is_taken_down
    if await listing_is_taken_down(db, property_obj.id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="listing_taken_down_after_report",
        )

    # WP3 gate: a listing without a landlord bio ships an anonymous counterparty.
    if not ((property_obj.landlord.bio if property_obj.landlord else "") or "").strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="landlord_bio_required",
        )

    # Check per-room media coverage
    room_details = cast(list, property_obj.room_details) if property_obj.room_details else []
    if len(room_details) > 0:
        # Query all media for this property
        from app.models.property import PropertyMedia

        media_result = await db.execute(
            select(PropertyMedia).where(PropertyMedia.property_id == property_id)
        )
        all_media = media_result.scalars().all()

        # Build set of room indices that have media
        rooms_with_media = set()
        has_common_media = False
        for m in all_media:
            if m.room_index is not None:
                rooms_with_media.add(m.room_index)
            else:
                has_common_media = True

        # Check each room has at least 1 photo or video
        missing_rooms = []
        for i, room in enumerate(room_details):
            if i not in rooms_with_media:
                label = room.get("label", f"Room {i + 1}")
                missing_rooms.append(label)

        if missing_rooms:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Missing media for: {', '.join(missing_rooms)}. Upload at least 1 photo or video per room.",
            )
    else:
        # No room_details — fall back to property-level check
        photos = cast(Optional[list], property_obj.photos)
        if not photos or len(photos) == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Property must have at least 1 photo or video to publish",
            )

    # ── French Compliance Validations ──────────────────────────────────────

    # DPE class: décence énergétique (a class no longer rentable is refused, an
    # expired certificate is acknowledged) and L126-33 (the class must appear in the ad, and be accurate).
    od = cast(dict, property_obj.ownership_data or {})
    assessment = _assess_energy(property_obj)

    # L126-33: a rental ad must state the DPE class.
    if assessment.authoritative_class is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "A DPE (Diagnostic de Performance Énergétique) class is required to "
                "publish a rental listing (Art. L126-33 CCH). — Une classe DPE est "
                "obligatoire pour publier une annonce de location (art. L126-33 CCH)."
            ),
        )

    if property_obj.dpe_rating != assessment.authoritative_class:
        property_obj.dpe_rating = assessment.authoritative_class  # type: ignore

    _refuse_unrentable_class(assessment)

    acknowledged = payload.acknowledge_dpe_warning if payload else False
    if assessment.requires_acknowledgment and not acknowledged:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "dpe_acknowledgment_required",
                "warnings": [
                    {"code": w.code, "severity": w.severity, "en": w.en, "fr": w.fr}
                    for w in assessment.warnings
                ],
            },
        )
    if assessment.requires_acknowledgment and acknowledged:
        property_obj.ownership_data = {  # type: ignore
            **od,
            "dpe_decence_acknowledged_at": naive_utcnow().isoformat(),
            "dpe_decence_acknowledged_class": assessment.authoritative_class,
        }

    # Remaining French compliance (deposit cap, surface, rent control) — consolidated.
    from app.services.french_compliance import validate_property_compliance
    compliance_errors = validate_property_compliance(property_obj)
    if compliance_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=" ".join(compliance_errors),
        )

    # ── End French Compliance ────────────────────────────────────────────

    # PR-7: Zone tendue advisory — non-blocking, stored for audit + surfaced via
    # is_zone_tendue on PropertyResponse. Advisory fires when in zone tendue and
    # loyer_reference_majore absent; cleared on re-publish if landlord supplies
    # it (prevents stale advisory).
    from app.services.zone_tendue import is_zone_tendue
    _od = cast(dict, property_obj.ownership_data or {})
    postal_code_str = cast(Optional[str], property_obj.postal_code)
    if postal_code_str and is_zone_tendue(postal_code_str) and not property_obj.loyer_reference_majore:
        property_obj.ownership_data = {  # type: ignore
            **_od,
            "zone_tendue_advisory": True,
            "zone_tendue_note": (
                "This property is in a zone tendue. Encadrement des loyers (Loi ALUR/"
                "ELAN Art. 140) may apply — set loyer_reference_majore to validate "
                "rent compliance. / Ce bien est en zone tendue. L'encadrement des "
                "loyers peut s'appliquer — renseignez le loyer de référence majoré "
                "pour valider la conformité."
            ),
        }
    elif _od.get("zone_tendue_advisory"):
        # Landlord has since supplied loyer_reference_majore — clear stale advisory.
        property_obj.ownership_data = {  # type: ignore
            k: v for k, v in _od.items()
            if k not in ("zone_tendue_advisory", "zone_tendue_note")
        }

    # Publish
    property_obj.status = "active"  # type: ignore
    property_obj.published_at = naive_utcnow()  # type: ignore

    await db.commit()
    await db.refresh(property_obj)

    return property_obj


@router.post("/{property_id}/media-session", response_model=MediaSessionResponse)
@limiter.limit("10/minute")
async def create_media_session(
    request: Request,
    property_id: UUID,
    room_index: Optional[int] = Query(None, description="Room index (0-based)"),
    room_label: Optional[str] = Query(None, description="Room label e.g. 'Bedroom 1'"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a shareable link/QR code for media capture, optionally scoped to a room"""

    # Get property
    result = await db.execute(select(Property).where(Property.id == property_id))
    property_obj = result.scalar_one_or_none()

    if not property_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    # Check ownership
    if property_obj.landlord_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only create media sessions for your own properties",
        )

    # Generate unique code
    verification_code = secrets.token_urlsafe(32)

    # Create session
    session = PropertyMediaSession(
        property_id=property_id,
        verification_code=verification_code,
        generated_by=current_user.id,
        expires_at=naive_utcnow() + timedelta(days=7),
        target_address=f"{property_obj.address_line1}, {property_obj.city} {property_obj.postal_code}",
        target_latitude=property_obj.latitude,
        target_longitude=property_obj.longitude,
        gps_radius_meters=500,
        room_index=room_index,
        room_label=room_label,
    )

    db.add(session)
    await db.commit()
    await db.refresh(session)

    # Generate URL
    from app.core.config import settings

    capture_url = f"{settings.FRONTEND_URL}/capture/{verification_code}"

    # Fetch room details for the capture page room selector
    rooms_list = _rooms_for_capture(cast(Optional[list], property_obj.room_details))

    return {
        "id": session.id,
        "property_id": property_id,
        "verification_code": verification_code,
        "capture_url": capture_url,
        "expires_at": session.expires_at,
        "target_address": session.target_address,
        "target_latitude": session.target_latitude,
        "target_longitude": session.target_longitude,
        "gps_radius_meters": session.gps_radius_meters,
        "location_verified": session.location_verified,
        "room_index": session.room_index,
        "room_label": session.room_label,
        "rooms": rooms_list,
    }


async def _active_media_session(db: AsyncSession, code: str) -> PropertyMediaSession:
    """The capture session behind a code, or 404 / 400 when it cannot be used."""
    result = await db.execute(
        select(PropertyMediaSession).where(
            PropertyMediaSession.verification_code == _lookup_code(code)
        )
    )
    session = result.scalar_one_or_none()

    if not session or not session.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid or expired session",
        )

    if session.expires_at < naive_utcnow():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Session has expired",
        )
    return session


def _walkthrough_fields(property_obj) -> dict:
    """What the capture page needs to show the tap lists for one listing."""
    return {
        "bedrooms": bedroom_count(property_obj.room_details),
        "is_colocation": bool(property_obj.is_colocation),
        "answers": property_obj.walkthrough_answers or {},
        "flatmates": property_obj.flatmates if property_obj.is_colocation else None,
    }


@router.get("/media-sessions/{code}")
async def get_media_session(
    code: str,
    db: AsyncSession = Depends(get_db),
):
    """Get media session details by verification code (no auth — used by mobile capture page)"""

    session = await _active_media_session(db, code)

    # Get property for room details
    prop_result = await db.execute(
        select(Property).where(Property.id == session.property_id)
    )
    property_obj = prop_result.scalar_one_or_none()

    rooms_list = _rooms_for_capture(cast(Optional[list], property_obj.room_details)) if property_obj else None

    # Check if a video walkthrough has already been uploaded
    video_res = await db.execute(
        select(func.count(PropertyMedia.id)).where(
            and_(
                PropertyMedia.property_id == session.property_id,
                PropertyMedia.media_type == "video",
            )
        )
    )
    has_video = (video_res.scalar_one_or_none() or 0) > 0

    return {
        "target_address": session.target_address,
        "target_latitude": float(cast(Decimal, session.target_latitude)) if session.target_latitude else None,
        "target_longitude": float(cast(Decimal, session.target_longitude)) if session.target_longitude else None,
        "gps_radius_meters": session.gps_radius_meters,
        "location_verified": session.location_verified or False,
        "expires_at": session.expires_at,
        "rooms": rooms_list,
        "has_video": has_video,
        "walkthrough": _walkthrough_fields(property_obj) if property_obj else None,
    }


class WalkthroughAnswersIn(BaseModel):
    """One space's answers from the capture page, and/or the household card."""

    space: Optional[str] = None
    answers: Optional[dict] = None
    flatmates: Optional[dict] = None


@router.put("/media-sessions/{code}/answers")
@limiter.limit("60/minute")
async def save_walkthrough_answers(
    request: Request,
    code: str,
    body: WalkthroughAnswersIn,
    db: AsyncSession = Depends(get_db),
):
    """One space's tap list and/or the household card (no auth: the session code is the
    key, and it can only write to its own listing)."""

    if body.space is None and body.flatmates is None:
        raise HTTPException(status_code=422, detail="Send a space with its answers, or the household card")
    if body.space is not None and body.answers is None:
        raise HTTPException(status_code=422, detail="Send the answers for the space")

    session = await _active_media_session(db, code)
    # Locked: two spaces saved at the same moment must not overwrite each other's merge.
    prop_result = await db.execute(
        select(Property).where(Property.id == session.property_id).with_for_update()
    )
    property_obj = prop_result.scalar_one_or_none()
    if not property_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid or expired session")

    _apply_walkthrough(
        property_obj,
        {body.space: body.answers} if body.space is not None else None,
        body.flatmates,
        flatmates_sent=body.flatmates is not None,
    )
    _refresh_furnished(property_obj)
    property_obj.updated_at = naive_utcnow()  # type: ignore
    await db.commit()
    await db.refresh(property_obj)
    return _walkthrough_fields(property_obj)


@router.post("/media/upload")
@limiter.limit("20/minute")
async def upload_media(
    request: Request,
    file: UploadFile = File(...),
    metadata: Optional[str] = Query(None),  # JSON string
    verification_code: Optional[str] = Query(None),
    metadata_form: Optional[str] = Form(None, alias="metadata"),
    verification_code_form: Optional[str] = Form(None, alias="verification_code"),
    db: AsyncSession = Depends(get_db),
):
    """Upload property media with GPS verification"""
    final_verification_code = verification_code or verification_code_form
    if not final_verification_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code is required."
        )

    final_metadata_raw = metadata or metadata_form or "{}"

    # File type validation
    ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}
    ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm", ".avi", ".m4v"}
    ALLOWED_IMAGE_MIMETYPES = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}
    ALLOWED_VIDEO_MIMETYPES = {"video/mp4", "video/quicktime", "video/webm", "video/x-msvideo", "video/x-m4v"}
    ALLOWED_EXTENSIONS = ALLOWED_IMAGE_EXTENSIONS | ALLOWED_VIDEO_EXTENSIONS
    ALLOWED_MIMETYPES = ALLOWED_IMAGE_MIMETYPES | ALLOWED_VIDEO_MIMETYPES

    MAX_IMAGE_SIZE = 10 * 1024 * 1024   # 10MB for images
    MAX_VIDEO_SIZE = 100 * 1024 * 1024  # 100MB for videos
    
    file_ext = os.path.splitext(file.filename.lower())[1] if file.filename else ""
    content_type = (file.content_type or "").lower()

    if file_ext not in ALLOWED_EXTENSIONS and content_type not in ALLOWED_MIMETYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type '{file_ext}'. Allowed: images ({', '.join(sorted(ALLOWED_IMAGE_EXTENSIONS))}), videos ({', '.join(sorted(ALLOWED_VIDEO_EXTENSIONS))})."
        )

    is_video = file_ext in ALLOWED_VIDEO_EXTENSIONS or content_type in ALLOWED_VIDEO_MIMETYPES
    max_file_size = MAX_VIDEO_SIZE if is_video else MAX_IMAGE_SIZE

    # File size validation
    try:
        file.file.seek(0, 2)
        file_size = file.file.tell()
        file.file.seek(0)
    except Exception:
        file_size = 0

    if file_size > max_file_size:
        limit_mb = max_file_size // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File size exceeds the {limit_mb}MB limit for {'videos' if is_video else 'images'}."
        )

    import json
    from pydantic import ValidationError

    # Parse metadata
    try:
        meta = json.loads(final_metadata_raw) if isinstance(final_metadata_raw, str) else final_metadata_raw
        if not isinstance(meta, dict):
            meta = {}
        if is_video and "media_type" not in meta:
            meta["media_type"] = "video"
        meta_obj = MediaUploadMetadata(**meta)
        if meta_obj.captured_at is None:
            meta_obj.captured_at = naive_utcnow()
    except json.JSONDecodeError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid metadata JSON: {e}",
        )
    except ValidationError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=e.errors(),
        )

    # Get session
    result = await db.execute(
        select(PropertyMediaSession).where(
            PropertyMediaSession.verification_code == _lookup_code(final_verification_code)
        )
    )
    session = result.scalar_one_or_none()

    if not session or not session.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid or expired verification code",
        )

    # Check expiry
    if session.expires_at < naive_utcnow():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired",
        )

    # Max 1 video per property check
    if meta_obj.media_type == "video":
        v_res = await db.execute(
            select(func.count(PropertyMedia.id)).where(
                and_(
                    PropertyMedia.property_id == session.property_id,
                    PropertyMedia.media_type == "video",
                )
            )
        )
        existing_videos = v_res.scalar_one_or_none() or 0
        if existing_videos >= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A video walkthrough has already been uploaded for this property (maximum 1 video allowed).",
            )

    # GPS verification (if coordinates provided)
    distance = None
    gps_verified = False
    verification_status = "pending_review"

    # Check accuracy — if too inaccurate (>200m), treat as unverified
    accuracy_ok = True
    if meta_obj.gps_accuracy and meta_obj.gps_accuracy > 200:
        accuracy_ok = False

    if meta_obj.latitude and meta_obj.longitude and accuracy_ok:
        if session.target_latitude and session.target_longitude:
            distance = calculate_distance(
                cast(Decimal, session.target_latitude),
                cast(Decimal, session.target_longitude),
                meta_obj.latitude,
                meta_obj.longitude,
            )

            # Check if within radius
            if distance <= session.gps_radius_meters:
                gps_verified = True
                verification_status = "verified"

                # Persist session-level verification (verify-once)
                if not session.location_verified:
                    session.location_verified = True  # type: ignore
                    session.location_verified_at = naive_utcnow()  # type: ignore

    # Determine room info — prefer metadata over session
    upload_room_index = meta_obj.room_index if meta_obj.room_index is not None else session.room_index
    upload_room_label = meta_obj.room_label or session.room_label

    # Save file via cloud storage service (R2 / local fallback)
    from io import BytesIO
    from app.services.storage import storage

    content = await file.read()
    file_extension = os.path.splitext(file.filename)[1] if file.filename else ""
    if not file_extension:
        # Infer extension from MIME type (common for mobile camera captures)
        _mime_to_ext = {
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp",
            "image/heic": ".heic",
            "image/heif": ".heif",
            "video/mp4": ".mp4",
            "video/quicktime": ".mov",
            "video/webm": ".webm",
        }
        file_extension = _mime_to_ext.get((file.content_type or "").lower(), ".jpg")
    safe_filename = f"{secrets.token_urlsafe(16)}{file_extension}"

    try:
        upload_result = await storage.upload_file(
            file_data=BytesIO(content),
            filename=safe_filename,
            content_type=file.content_type or "application/octet-stream",
            folder=f"properties/{session.property_id}",
        )
        file_url = upload_result["url"]
    except RuntimeError as e:
        logger.error(f"Storage runtime error: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Storage service unavailable: {e}",
        )
    except Exception as e:
        logger.exception("Unexpected error during media upload")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error during upload",
        )

    # Create media record
    media = PropertyMedia(
        property_id=session.property_id,
        session_id=session.id,
        media_type=meta_obj.media_type,
        file_url=file_url,
        file_size=len(content),
        room_index=upload_room_index,
        room_label=upload_room_label,
        captured_latitude=meta_obj.latitude,
        captured_longitude=meta_obj.longitude,
        gps_accuracy=Decimal(str(meta_obj.gps_accuracy)) if meta_obj.gps_accuracy else None,
        distance_from_target=Decimal(str(distance)) if distance else None,
        captured_at=meta_obj.captured_at.replace(tzinfo=None) if meta_obj.captured_at else None,
        device_id=meta_obj.device_id,
        watermark_address=meta_obj.watermark_address,
        verification_status=verification_status,
        verified_at=naive_utcnow() if verification_status == "verified" else None,
    )

    db.add(media)

    # Update property photos array
    result = await db.execute(
        select(Property).where(Property.id == session.property_id).with_for_update()
    )
    property_obj = result.scalar_one_or_none()

    if property_obj:
        # Crucial: Initialize photos as a NEW list if it's currently None or empty
        # If we use += or append to an object pulled from SQLAlchemy without flag_modified, it might not track correctly.
        photos = cast(Optional[list], property_obj.photos)
        current_photos = list(photos) if photos else []
        
        current_photos.append({
            "url": media.file_url,
            "order": len(current_photos),
            "room_index": upload_room_index,
            "room_label": upload_room_label,
            "media_type": meta_obj.media_type,
            "gps_verified": gps_verified,
        })
        
        property_obj.photos = current_photos  # type: ignore
        flag_modified(property_obj, "photos")

    await db.commit()
    await db.refresh(media)

    return {
        "message": "Media uploaded successfully",
        "media_id": str(media.id),
        "room_index": media.room_index,
        "room_label": media.room_label,
        "media_type": meta_obj.media_type,
        "gps_verified": gps_verified,
        "distance_meters": int(distance) if distance else None,
        "verification_status": verification_status,
    }


class RoomStatusUpdate(BaseModel):
    status: str  # 'available' | 'occupied'
    available_from: Optional[str] = None


@router.patch("/{property_id}/rooms/{room_index}/status")
async def update_room_status(
    property_id: UUID,
    room_index: int,
    payload: RoomStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update occupancy status and availability date of a colocation room"""
    result = await db.execute(select(Property).where(Property.id == property_id))
    property_obj = result.scalar_one_or_none()

    if not property_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Property not found"
        )

    if property_obj.landlord_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Permission denied"
        )

    room_details = list(cast(list, property_obj.room_details) or [])
    if room_index < 0 or room_index >= len(room_details):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid room index"
        )

    room = dict(room_details[room_index])
    room["status"] = payload.status
    if payload.available_from:
        room["available_from"] = payload.available_from
    elif payload.status == "occupied":
        room.pop("available_from", None)

    room_details[room_index] = room
    property_obj.room_details = room_details  # type: ignore
    flag_modified(property_obj, "room_details")

    await db.commit()
    await db.refresh(property_obj)

    return {
        "message": "Room status updated successfully",
        "room_details": property_obj.room_details,
    }
