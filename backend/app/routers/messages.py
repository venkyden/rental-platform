"""
Messaging API router for Unified Inbox.
Handles conversations, messages, and read status.
"""

import logging
from app.core.timeutils import UtcDatetime, naive_utcnow
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import and_, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.messages import Conversation, Message
from app.models.property import Property
from app.models.user import User
from app.routers.auth import get_current_user
from app.services.listing_privacy import landlords_known_to, name_shown, place_of, streets_open_to
from app.services.message_safety import scan_message
from app.services.notification_service import NotificationService

from app.core.emails import LowercaseEmailText

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Messaging"])

# Bound message bodies: the DB column is unbounded Text, so without this an
# arbitrarily large payload is a storage/DoS vector. 5000 chars is generous
# for a rental enquiry.
_MAX_MESSAGE_LEN = 5000


# --- Schemas ---


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=_MAX_MESSAGE_LEN)
    message_type: str = "text"
    metadata: dict = {}


class MessageResponse(BaseModel):
    id: UUID
    conversation_id: UUID
    sender_id: UUID
    sender_name: Optional[str] = None
    content: str
    message_type: str
    metadata: dict
    is_read: bool
    created_at: UtcDatetime
    # Non-blocking anti-scam advisories (deposit-theft patterns). Advisory only —
    # Roomivo states facts, the reader decides (never gates the message).
    safety_advisories: List[str] = []

    class Config:
        from_attributes = True


class ConversationCreate(BaseModel):
    property_id: UUID
    tenant_email: LowercaseEmailText
    subject: Optional[str] = None
    initial_message: str = Field(min_length=1, max_length=_MAX_MESSAGE_LEN)


class ConversationSummary(BaseModel):
    id: UUID
    property_id: UUID
    property_title: Optional[str] = None
    property_address: Optional[str] = None
    # None when the name may not be shown and has no clear given name.
    other_party_name: Optional[str] = None
    subject: Optional[str] = None
    status: str
    last_message_preview: Optional[str] = None
    last_message_at: UtcDatetime
    unread_count: int
    created_at: UtcDatetime

    class Config:
        from_attributes = True


class ConversationDetail(BaseModel):
    id: UUID
    property_id: UUID
    property_title: Optional[str] = None
    landlord_name: Optional[str] = None
    tenant_name: Optional[str] = None
    subject: Optional[str] = None
    status: str
    messages: List[MessageResponse]
    created_at: UtcDatetime

    class Config:
        from_attributes = True


class UnreadCountResponse(BaseModel):
    total_unread: int
    by_property: dict


# --- Endpoints ---


@router.get("/inbox", response_model=List[ConversationSummary])
async def get_inbox(
    status: Optional[str] = Query(
        None, description="Filter by status: active, archived, resolved"
    ),
    property_id: Optional[UUID] = Query(None, description="Filter by property"),
    limit: int = Query(50, le=100),
    offset: int = Query(0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Get all conversations for the current user (landlord or tenant).
    Sorted by last message date, most recent first.
    """
    from sqlalchemy.orm import selectinload
    
    # Build query - user can be either landlord or tenant
    # Eager load relationships to prevent N+1 queries
    query = select(Conversation).where(
        or_(
            Conversation.landlord_id == current_user.id,
            Conversation.tenant_id == current_user.id,
        )
    ).options(
        selectinload(Conversation.property),
        selectinload(Conversation.landlord),
        selectinload(Conversation.tenant),
        # We only need the last message for the preview
        # But selectinload(Conversation.messages) would load ALL messages.
        # For simplicity and given typical conversation sizes, this is usually acceptable,
        # but we'll optimize by just accessing what we loaded.
        selectinload(Conversation.messages)
    )

    if status:
        query = query.where(Conversation.status == status)
    if property_id:
        query = query.where(Conversation.property_id == property_id)

    query = (
        query.order_by(desc(Conversation.last_message_at)).offset(offset).limit(limit)
    )

    result = await db.execute(query)
    conversations = result.scalars().all()

    open_streets = await streets_open_to(
        db, current_user.id, [c.property_id for c in conversations if c.tenant_id == current_user.id])
    known = await landlords_known_to(
        db, current_user.id, [c.property_id for c in conversations if c.tenant_id == current_user.id])

    # Build response
    summaries = []
    for conv in conversations:
        is_landlord = conv.landlord_id == current_user.id
        unread = conv.unread_count_landlord if is_landlord else conv.unread_count_tenant
        
        prop = conv.property
        other_user = conv.tenant if is_landlord else conv.landlord
        # Applicants are named only to a landlord whose identity is checked
        # (applications._for_landlord); a landlord, to a student they accepted.
        street_open = is_landlord or conv.property_id in open_streets
        in_full = current_user.identity_verified if is_landlord else conv.property_id in known
        
        # Get last message from the preloaded messages list
        last_msg = conv.messages[-1] if conv.messages else None

        summaries.append(
            ConversationSummary(
                id=conv.id,
                property_id=conv.property_id,
                property_title=prop.title if prop else "Unknown Property",
                property_address=place_of(prop, street_open) if prop else None,
                other_party_name=name_shown(other_user, in_full),
                subject=conv.subject,
                status=conv.status,
                last_message_preview=last_msg.content[:100] if last_msg else None,
                last_message_at=conv.last_message_at,
                unread_count=unread,
                created_at=conv.created_at,
            )
        )

    return summaries


@router.get("/inbox/unread-count", response_model=UnreadCountResponse)
async def get_unread_count(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Get total unread message count and breakdown by property."""
    # Get conversations where user has unread messages
    query = select(Conversation).where(
        or_(
            and_(
                Conversation.landlord_id == current_user.id,
                Conversation.unread_count_landlord > 0,
            ),
            and_(
                Conversation.tenant_id == current_user.id,
                Conversation.unread_count_tenant > 0,
            ),
        )
    )

    result = await db.execute(query)
    conversations = result.scalars().all()

    total = 0
    by_property = {}

    for conv in conversations:
        is_landlord = conv.landlord_id == current_user.id
        unread = conv.unread_count_landlord if is_landlord else conv.unread_count_tenant
        total += unread

        prop_id = str(conv.property_id)
        by_property[prop_id] = by_property.get(prop_id, 0) + unread

    return UnreadCountResponse(total_unread=total, by_property=by_property)


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a conversation with all messages."""
    query = select(Conversation).where(Conversation.id == conversation_id)
    result = await db.execute(query)
    conv = result.scalar_one_or_none()

    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    # Verify access
    if conv.landlord_id != current_user.id and conv.tenant_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Not authorized to view this conversation"
        )

    # Get property
    prop = (
        await db.execute(select(Property).where(Property.id == conv.property_id))
    ).scalar_one_or_none()

    # Get users
    landlord = (
        await db.execute(select(User).where(User.id == conv.landlord_id))
    ).scalar_one_or_none()
    tenant = (
        await db.execute(select(User).where(User.id == conv.tenant_id))
    ).scalar_one_or_none()

    if current_user.id == conv.landlord_id:
        in_full = bool(current_user.identity_verified)
    else:
        in_full = bool(await landlords_known_to(db, current_user.id, [conv.property_id]))
    landlord_name = name_shown(landlord, in_full or current_user.id == conv.landlord_id)
    tenant_name = name_shown(tenant, in_full or current_user.id == conv.tenant_id)

    # Get messages with sender names
    msg_query = (
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at)
    )
    messages_result = await db.execute(msg_query)
    messages = messages_result.scalars().all()

    message_responses = []
    for msg in messages:
        message_responses.append(
            MessageResponse(
                id=msg.id,
                conversation_id=msg.conversation_id,
                sender_id=msg.sender_id,
                sender_name=landlord_name if msg.sender_id == conv.landlord_id else tenant_name,
                content=msg.content,
                message_type=msg.message_type,
                metadata=msg.extra_data or {},
                is_read=msg.is_read,
                created_at=msg.created_at,
                safety_advisories=scan_message(msg.content),
            )
        )

    return ConversationDetail(
        id=conv.id,
        property_id=conv.property_id,
        property_title=prop.title if prop else None,
        landlord_name=landlord_name,
        tenant_name=tenant_name,
        subject=conv.subject,
        status=conv.status,
        messages=message_responses,
        created_at=conv.created_at,
    )


async def _tied_to_property(db: AsyncSession, user_id: UUID, property_id: UUID) -> bool:
    from app.models.application import Application
    from app.models.visits_and_leases import Lease, VisitSlot

    for model in (Application, VisitSlot, Lease):
        if await db.scalar(
            select(model.id).where(model.property_id == property_id, model.tenant_id == user_id).limit(1)
        ):
            return True
    return False


@router.post("/conversations", response_model=ConversationSummary)
async def create_conversation(
    data: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new conversation about a property."""
    # Verify property exists and user is landlord
    prop = (
        await db.execute(select(Property).where(Property.id == data.property_id))
    ).scalar_one_or_none()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")

    if prop.landlord_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Only property owner can initiate conversations"
        )
    # The reply names the tenant, and applicants are shown only to landlords
    # whose own identity is checked (see applications._for_landlord).
    if not current_user.identity_verified:
        raise HTTPException(
            status_code=403, detail="Identity verification required to contact applicants"
        )

    # A landlord may only write to someone tied to this property: an applicant,
    # a visitor or a tenant on a lease. An unknown email and a stranger get the
    # same answer, so this can't be used to learn who has an account.
    tenant = (
        await db.execute(select(User).where(User.email == data.tenant_email))
    ).scalar_one_or_none()
    if not tenant or not await _tied_to_property(db, tenant.id, prop.id):
        raise HTTPException(
            status_code=404, detail="No applicant, visitor or tenant with that email for this property"
        )

    # Check if conversation already exists
    existing = await db.execute(
        select(Conversation).where(
            and_(
                Conversation.property_id == data.property_id,
                Conversation.landlord_id == current_user.id,
                Conversation.tenant_id == tenant.id,
            )
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=400,
            detail="Conversation already exists for this property and tenant",
        )

    # Create conversation
    subject = data.subject or f"Regarding: {prop.title}"
    conv = Conversation(
        property_id=data.property_id,
        landlord_id=current_user.id,
        tenant_id=tenant.id,
        subject=subject,
        status="active",
        unread_count_tenant=1,  # Tenant has 1 unread (the initial message)
    )
    db.add(conv)
    await db.flush()  # Get conv.id

    # Add initial message
    msg = Message(
        conversation_id=conv.id,
        sender_id=current_user.id,
        content=data.initial_message,
        message_type="text",
    )
    db.add(msg)

    await db.commit()
    await db.refresh(conv)

    answer = ConversationSummary(
        id=conv.id,
        property_id=conv.property_id,
        property_title=prop.title,
        property_address=f"{prop.address_line1}, {prop.city}",
        other_party_name=tenant.full_name or "Unknown",
        subject=conv.subject,
        status=conv.status,
        last_message_preview=data.initial_message[:100],
        last_message_at=conv.last_message_at,
        unread_count=0,  # Sender has 0 unread
        created_at=conv.created_at,
    )
    await _tell_recipient(db, conv, msg, current_user)
    return answer


async def _tell_recipient(db: AsyncSession, conv: Conversation, msg: Message, sender: User) -> None:
    """Best effort: the message is already saved."""
    try:
        title = await db.scalar(select(Property.title).where(Property.id == conv.property_id))
        await NotificationService(db).notify_new_message(
            recipient_id=conv.tenant_id if sender.id == conv.landlord_id else conv.landlord_id,
            sender=sender,
            property_title=title or "",
            conversation_id=conv.id,
            message_id=msg.id,
        )
    except Exception:
        logger.warning("New-message notification failed", exc_info=True)
        await db.rollback()


@router.post(
    "/conversations/{conversation_id}/messages", response_model=MessageResponse
)
async def send_message(
    conversation_id: UUID,
    data: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a message in a conversation."""
    # Get conversation
    conv = (
        await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    ).scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    # Verify access
    if conv.landlord_id != current_user.id and conv.tenant_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Create message
    msg = Message(
        conversation_id=conversation_id,
        sender_id=current_user.id,
        content=data.content,
        # People send plain text only. Typed messages (lease_generated, system,
        # visit_*) and their metadata come from server code: a client-set
        # download_url would otherwise steer the other party's download.
        message_type="text",
        extra_data={},
    )
    db.add(msg)

    # Update conversation
    conv.last_message_at = naive_utcnow()

    # Increment unread count for the OTHER party
    from_landlord = current_user.id == conv.landlord_id
    all_read = not (conv.unread_count_tenant if from_landlord else conv.unread_count_landlord)
    if from_landlord:
        conv.unread_count_tenant += 1
    else:
        conv.unread_count_landlord += 1

    await db.commit()
    await db.refresh(msg)

    answer = MessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_id=msg.sender_id,
        sender_name=current_user.full_name or "Unknown",
        content=msg.content,
        message_type=msg.message_type,
        metadata=msg.extra_data or {},
        is_read=msg.is_read,
        created_at=msg.created_at,
        safety_advisories=scan_message(msg.content),
    )
    if all_read:  # the first one waiting: those that follow add nothing
        await _tell_recipient(db, conv, msg, current_user)
    return answer


@router.post("/conversations/{conversation_id}/read")
async def mark_as_read(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Mark all messages in a conversation as read."""
    conv = (
        await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    ).scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    if conv.landlord_id != current_user.id and conv.tenant_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Reset unread count for current user
    if current_user.id == conv.landlord_id:
        conv.unread_count_landlord = 0
    else:
        conv.unread_count_tenant = 0

    # Mark messages as read
    await db.execute(
        Message.__table__.update()
        .where(
            and_(
                Message.conversation_id == conversation_id,
                Message.sender_id != current_user.id,
                Message.is_read == False,
            )
        )
        .values(is_read=True, read_at=naive_utcnow())
    )
    await NotificationService(db).mark_conversation_read(current_user.id, conversation_id)

    await db.commit()

    return {"message": "Marked as read"}


@router.post("/conversations/{conversation_id}/archive")
async def archive_conversation(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Archive a conversation."""
    conv = (
        await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    ).scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    if conv.landlord_id != current_user.id and conv.tenant_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    conv.status = "archived"
    await db.commit()

    return {"message": "Conversation archived"}


# --- Helper function for auto-creating messages from other features ---


async def create_system_message(
    db: AsyncSession,
    property_id: UUID,
    landlord_id: UUID,
    tenant_id: UUID,
    content: str,
    message_type: str,
    metadata: dict = None,
) -> Message:
    """
    Create or get conversation and add a system message.
    Used by visit booking, lease generation, etc.
    """
    # Get or create conversation
    conv = (
        await db.execute(
            select(Conversation).where(
                and_(
                    Conversation.property_id == property_id,
                    Conversation.landlord_id == landlord_id,
                    Conversation.tenant_id == tenant_id,
                )
            )
        )
    ).scalar_one_or_none()

    if not conv:
        # Get property for subject
        prop = (
            await db.execute(select(Property).where(Property.id == property_id))
        ).scalar_one_or_none()
        conv = Conversation(
            property_id=property_id,
            landlord_id=landlord_id,
            tenant_id=tenant_id,
            subject=f"Regarding: {prop.title if prop else 'Property'}",
            status="active",
        )
        db.add(conv)
        await db.flush()

    # Create message
    msg = Message(
        conversation_id=conv.id,
        sender_id=landlord_id,  # System messages attributed to landlord
        content=content,
        message_type=message_type,
        extra_data=metadata or {},
    )
    db.add(msg)

    # Update conversation
    conv.last_message_at = naive_utcnow()
    conv.unread_count_tenant += 1

    await db.commit()
    await db.refresh(msg)

    return msg


async def post_lease_ready_message(db: AsyncSession, lease) -> None:
    """Tell the tenant in chat that their lease is ready, with a download button.

    The chat button builds /leases/{lease_id}/download from lease_id. Only a
    tenant who reached out about the property gets it. Posting is best effort: the lease is already saved, so a failure here is logged and
    never undoes or fails the lease creation.
    """
    # Read everything before the try: a rollback expires the lease object.
    property_id, landlord_id, tenant_id, lease_id = (
        lease.property_id, lease.landlord_id, lease.tenant_id, lease.id
    )
    # Only a tenant who reached out about this home gets the message: a live
    # application for it, or a message they sent in this landlord's thread
    # about it. A landlord can open a thread with any address, so a thread
    # alone is not enough; a lease naming a stranger must not reach their inbox.
    from app.models.application import Application
    linked = await db.scalar(
        select(Application.id).where(
            Application.tenant_id == tenant_id,
            Application.property_id == property_id,
            Application.status.in_(("pending", "reviewing", "approved", "lease_created")),
        ).limit(1)
    ) or await db.scalar(
        select(Message.id)
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(
            Conversation.property_id == property_id,
            Conversation.landlord_id == landlord_id,
            Conversation.tenant_id == tenant_id,
            Message.sender_id == tenant_id,
        )
        .limit(1)
    )
    if not linked:
        return
    try:
        await create_system_message(
            db,
            property_id=property_id,
            landlord_id=landlord_id,
            tenant_id=tenant_id,
            content="Votre bail est prêt. Téléchargez-le et relisez-le avant de signer.",
            message_type="lease_generated",
            metadata={"lease_id": str(lease_id)},
        )
    except Exception:
        await db.rollback()
        logger.exception("Could not post the lease-ready message for lease %s", lease_id)
