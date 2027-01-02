"""
The first payment of a signed lease: what to pay, when, and to which account.

The transfer is made outside Roomivo, which neither holds nor guarantees the money.
Bank details exist here only once both have signed. They are confirmed by a code sent
by email, kept encrypted, never logged, and erased when everything is marked received,
or 60 days after the lease starts (services/bank_details.py).
"""

import hmac
import re
import secrets
from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.timeutils import utcnow
from app.models.agency import Agency
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.auth import get_current_user
from app.routers.esign import _STEP_UP_MAX_ATTEMPTS as MAX_ATTEMPTS
from app.routers.esign import _STEP_UP_TTL_SECONDS as CODE_LIFE
from app.routers.esign import _step_up_digest as digest_of
from app.routers.inventory import SIGNED_LEASE
from app.services import esign
from app.services.agency_rules import card_problem
from app.services.bank_details import oldest_start_kept
from app.services.email import email_service
from app.services.fr_2ddoc import _strip_accents
from app.services.notification_service import tell_quietly

router = APIRouter(prefix="/leases/{lease_id}/first-payment", tags=["First payment"])


class BankDetails(BaseModel):
    iban: str = Field(max_length=60)
    holder: str = Field(max_length=120)


class ConfirmedBankDetails(BankDetails):
    code: str = Field(max_length=10)


class Mark(BaseModel):
    part: Literal["deposit", "rent"]


def _checked(body: BankDetails) -> tuple[str, str]:
    """Refused by a code of our own: a schema error would carry what was typed."""
    iban, holder = re.sub(r"[\s-]", "", body.iban).upper(), " ".join(body.holder.split())
    if not re.fullmatch(r"[A-Z]{2}\d{2}[A-Z0-9]{11,30}", iban) or (iban.startswith("FR") and len(iban) != 27) or (
            int("".join(str(int(c, 36)) for c in iban[4:] + iban[:4])) % 97 != 1):
        raise HTTPException(status_code=422, detail="iban_wrong")
    if len(holder) < 2:
        raise HTTPException(status_code=422, detail="holder_missing")
    return iban, holder


async def _load(db: AsyncSession, lease_id: UUID, user: User, only: str | None = None) -> tuple[Lease, str]:
    """The signed lease and this person's side. `only`: a change, which one side may make."""
    query = select(Lease).where(Lease.id == lease_id)
    lease = await db.scalar(query.with_for_update() if only else query)
    party = esign.party_of(user, lease) if lease else None
    if party is None:
        raise HTTPException(status_code=404, detail="Lease not found")
    if only and party != only:
        raise HTTPException(status_code=403, detail="Not authorized")
    if lease.status not in SIGNED_LEASE:
        raise HTTPException(status_code=409, detail="payment_lease_not_signed")
    return lease, party


def _parts(lease: Lease) -> list[str]:
    return ["deposit", "rent"] if lease.deposit_amount > 0 else ["rent"]


def _all_received(lease: Lease, record: dict) -> bool:
    return all((record.get(part) or {}).get("received_at") for part in _parts(lease))


def _closed(lease: Lease) -> bool:
    """Too late to give an account here: it would be erased the next night."""
    return lease.start_date < oldest_start_kept()


def _locked(lease: Lease) -> bool:
    """The account stays the same from the first payment on, and isn't asked for once all is received."""
    record = lease.first_payment or {}
    return _all_received(lease, record) or bool(record.get("iban") and (record.get("deposit") or record.get("rent")))


async def _names_on_the_lease(db: AsyncSession, lease: Lease) -> list[str]:
    """Only names fixed by the signature or checked by Roomivo: the landlord can edit the listing."""
    audit = (lease.signature_data or {}).get("esign_audit") or []
    names = [entry.get("display_name") for entry in audit if entry.get("party") == "landlord"]
    answers = (lease.terms or {}).get("answers") or {}
    if answers.get("landlord_kind") in ("sci_familiale", "personne_morale"):  # otherwise the lease doesn't print it
        names.append(answers.get("company_name"))
    if await db.scalar(select(Property.by_agency).where(Property.id == lease.property_id)):
        agency = await db.scalar(select(Agency).where(Agency.user_id == lease.landlord_id))
        if card_problem(agency) is None:
            names.append(agency.name)
    return [name for name in names if name]


def _words(name: str) -> set[str]:
    return set(re.sub(r"[\W_]+", " ", _strip_accents(name)).split()) - {"m", "mr", "mme", "mlle", "monsieur", "madame"}


def _same_name(holder: str, names: list[str]) -> bool:
    """Every word, in any order: a shared surname is not the same person."""
    return bool(_words(holder)) and any(_words(holder) == _words(name) for name in names)


def _shown(lease: Lease, party: str) -> dict:
    record = lease.first_payment or {}
    signed = (lease.esign_manifest or {}).get("finalised_at")
    due = {"deposit": lease.start_date if lease.deposit_due == "keys" else None, "rent": lease.start_date}
    amounts = {"deposit": lease.deposit_amount, "rent": lease.rent_amount + lease.charges_amount}
    iban = record.get("iban")
    return {
        "your_party": party, "signed_at": signed,
        "parts": [{"part": part, "amount": amounts[part], "due": due[part],
                   "paid_at": (record.get(part) or {}).get("paid_at"),
                   "received_at": (record.get(part) or {}).get("received_at")} for part in _parts(lease)],
        # The landlord knows their own account: the last figures are enough to recognise it.
        "bank": {"iban": iban if party == "tenant" else iban[-4:], "holder": record["holder"],
                 "name_matches": record["name_matches"], "changed_at": record.get("changed_at")} if iban else None,
        "can_change": party == "landlord" and not _locked(lease) and not _closed(lease),
        "closed": _closed(lease),
    }


def _require_changeable(lease: Lease) -> None:
    if _closed(lease):
        raise HTTPException(status_code=409, detail="payment_closed")
    if _locked(lease):
        raise HTTPException(status_code=409, detail="payment_started")


@router.get("")
async def read(lease_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return _shown(*await _load(db, lease_id, user))


@router.post("/code")
@limiter.limit("5/hour")
async def send_code(lease_id: UUID, body: BankDetails, request: Request,  # noqa: ARG001 (consumed by @limiter)
                    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """The code only confirms the account it was asked for."""
    iban, holder = _checked(body)
    lease, _ = await _load(db, lease_id, user, only="landlord")
    _require_changeable(lease)
    code = f"{secrets.randbelow(1_000_000):06d}"
    lease.first_payment = {**(lease.first_payment or {}), "step_up": {
        "digest": digest_of(lease, user.id, f"{iban}:{holder}:{code}"), "attempts": 0,
        "expires_at": (utcnow() + timedelta(seconds=CODE_LIFE)).isoformat()}}
    email, name = user.email, user.full_name or ""
    await db.commit()
    if not await email_service.send_bank_code(email, code, name, iban[-4:]):
        raise HTTPException(status_code=503, detail="sign_code_not_sent")
    return {"sent": True}


@router.put("")
async def save(lease_id: UUID, body: ConfirmedBankDetails, user: User = Depends(get_current_user),
               db: AsyncSession = Depends(get_db)):
    iban, holder = _checked(body)
    lease, party = await _load(db, lease_id, user, only="landlord")
    _require_changeable(lease)
    record = dict(lease.first_payment or {})
    pending = record.pop("step_up", None)
    if not pending or pending["attempts"] >= MAX_ATTEMPTS or utcnow() > datetime.fromisoformat(pending["expires_at"]):
        raise HTTPException(status_code=400, detail="sign_code_expired")
    if not hmac.compare_digest(pending["digest"], digest_of(lease, user.id, f"{iban}:{holder}:{body.code.strip()}")):
        lease.first_payment = {**record, "step_up": {**pending, "attempts": pending["attempts"] + 1}}
        await db.commit()  # counted before refusing
        raise HTTPException(status_code=400, detail="sign_code_wrong")

    changed = bool(record.get("iban")) and (record["iban"], record["holder"]) != (iban, holder)
    lease.first_payment = {
        **record, "iban": iban, "holder": holder,
        "name_matches": _same_name(holder, await _names_on_the_lease(db, lease)),
        "changed_at": utcnow().isoformat() if changed else record.get("changed_at")}
    tenant_id = lease.tenant_id
    await db.commit()
    await db.refresh(lease)
    answer = _shown(lease, party)
    if tenant_id:
        await tell_quietly(db, "notify_bank_changed" if changed else "notify_bank_ready", tenant_id, lease_id)
    return answer


async def _mark(db: AsyncSession, lease: Lease, party: str, part: str, when: str) -> dict:
    record = dict(lease.first_payment or {})
    if part not in _parts(lease):
        raise HTTPException(status_code=409, detail="payment_nothing_due")
    first_time = not (record.get(part) or {}).get(when)
    if first_time:
        record[part] = {**(record.get(part) or {}), when: utcnow().isoformat()}
        record.pop("step_up", None)
        if _all_received(lease, record):
            record = {p: record[p] for p in _parts(lease)}  # the bank details have served
        lease.first_payment = record
    recipient, lease_id = (lease.tenant_id if party == "landlord" else lease.landlord_id), lease.id
    await db.commit()
    await db.refresh(lease)
    answer = _shown(lease, party)
    if first_time and recipient:
        await tell_quietly(db, "notify_payment_received" if when == "received_at" else "notify_payment_sent",
                           recipient, lease_id)
    return answer


@router.post("/paid")
async def paid(lease_id: UUID, body: Mark, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    lease, party = await _load(db, lease_id, user, only="tenant")
    if not (lease.first_payment or {}).get("iban"):
        raise HTTPException(status_code=409, detail="payment_no_bank")
    return await _mark(db, lease, party, body.part, "paid_at")


@router.post("/received")
async def received(lease_id: UUID, body: Mark, user: User = Depends(get_current_user),
                   db: AsyncSession = Depends(get_db)):
    lease, party = await _load(db, lease_id, user, only="landlord")
    return await _mark(db, lease, party, body.part, "received_at")
