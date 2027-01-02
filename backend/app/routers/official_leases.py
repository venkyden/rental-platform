"""
The official lease, from the landlord's answers: start the form, preview, create,
correct and cancel. Signing is in `esign.py`; a landlord's own PDF goes through there too.
"""

import base64
import logging
from io import BytesIO
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.timeutils import utcnow
from app.models.agency import Agency
from app.models.application import Application
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.auth import get_current_user
from app.routers.messages import post_lease_ready_message
from app.services import esign, official_lease
from app.services.agency_rules import PROBLEMS_FR, publish_problem
from app.services.lease_agency import AgencyParty
from app.services.lease_document import ANNEXES, NOTICE, AnnexError, check_annex, missing_reports, notice_pdf
from app.services.lease_models.registry import CURRENT_TEMPLATE_VERSION
from app.services.lease_terms import LeaseTerms
from app.services.notification_service import tell_quietly
from app.services.storage import StorageUnavailableError, storage

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/leases", tags=["leases"])

MAX_ANNEXES_MB = 20  # all diagnostics of one lease together
_CLOSED = ("signed", "active", "terminated", "cancelled")


def _refuse(reasons: list[str], fields: Optional[list[str]] = None) -> HTTPException:
    """What the form shows: sentences to read, and the answers to look at again."""
    return HTTPException(status_code=422, detail={"reasons": reasons, "fields": fields or []})


def _read_terms(raw) -> LeaseTerms:
    try:
        return LeaseTerms.model_validate_json(raw) if isinstance(raw, str) else LeaseTerms.model_validate(raw)
    except ValidationError as error:
        problems = error.errors(include_url=False, include_input=False)
        raise _refuse(
            [str(p["ctx"]["error"]) for p in problems if p["type"] == "value_error" and not p["loc"]],
            sorted({str(p["loc"][0]) for p in problems if p["loc"]}),
        ) from error


def _checked_landlord(user: User = Depends(get_current_user)) -> User:
    if not user.identity_verified:
        raise HTTPException(status_code=403, detail="Faites contrôler votre identité avant de préparer un bail.")
    return user


async def _deal(db: AsyncSession, landlord: User, application_id: Optional[UUID], lease_id: Optional[UUID],
                lock: bool = False) -> tuple[Application, Property, User, Optional[Lease]]:
    """The accepted application, the home, the tenant, and the lease if there is one."""
    def query(model, *where):
        found = select(model).where(*where)
        return db.scalar(found.with_for_update() if lock else found)

    lease = application = None
    if lease_id:
        lease = await query(Lease, Lease.id == lease_id)
        if lease:
            application = await query(
                Application, Application.property_id == lease.property_id, Application.tenant_id == lease.tenant_id,
                Application.status == "lease_created")
    elif application_id:
        application = await query(Application, Application.id == application_id)
    home = application and await db.get(Property, application.property_id)
    if not home or home.landlord_id != landlord.id:
        raise HTTPException(status_code=404, detail="Dossier introuvable.")
    if lease and lease.status in _CLOSED:
        raise HTTPException(status_code=409, detail="Ce bail est signé ou annulé : il ne peut plus changer.")
    if not lease and application.status != "approved":
        raise HTTPException(status_code=409, detail="Un bail se prépare à partir d'une candidature acceptée.")
    return application, home, await db.get(User, application.tenant_id), lease


async def _agency_of(db: AsyncSession, home: Property, agent: User) -> tuple[Optional[AgencyParty], Optional[str]]:
    """The agency the lease names, or why it can't write one: its card must be approved and current."""
    if not home.by_agency:
        return None, None
    agency = await db.scalar(select(Agency).where(Agency.user_id == agent.id))
    problem = publish_problem(home, agency)
    if problem:
        return None, PROBLEMS_FR[problem]
    return AgencyParty(
        name=agency.name, agent=agent.full_name, card_number=agency.card_number, card_issuer=agency.card_issuer,
        guarantor=agency.guarantor, fee_zone=home.agency_fee_zone, fee=home.agency_fee,
        inventory_fee=home.agency_inventory_fee), None


async def _agency_for(db: AsyncSession, home: Property, agent: User) -> Optional[AgencyParty]:
    agency, problem = await _agency_of(db, home, agent)
    if problem:
        raise HTTPException(status_code=409, detail=problem)
    return agency


def _answers_to_start(home: Property, lease: Optional[Lease]) -> dict:
    """What the listing says, and above it what was agreed for a lease the landlord uploaded."""
    answers = official_lease.answers_from_listing(home)
    if lease is None:
        return answers
    answers.pop("listed_total", None)
    return {**answers, "lease_type": lease.lease_type, "start_date": lease.start_date, "rent": float(lease.rent_amount),
            "charges": float(lease.charges_amount or 0), "deposit": float(lease.deposit_amount or 0)}


@router.get("/official/form")
async def lease_form(application_id: Optional[UUID] = None, lease_id: Optional[UUID] = None,
                     landlord: User = Depends(_checked_landlord), db: AsyncSession = Depends(get_db)):
    """The form, filled with the lease being corrected, or with what the listing says."""
    application, home, tenant, lease = await _deal(db, landlord, application_id, lease_id)
    agency, agency_problem = await _agency_of(db, home, landlord)
    kept = (lease.terms if lease else None) or {}
    return {
        "application_id": application.id,
        "lease_id": lease.id if lease else None,
        "tenant_name": tenant.full_name,
        "tenant_checked": bool(tenant.identity_verified),
        "landlord_name": landlord.full_name,
        "home_title": home.title,
        "agency": agency and {"name": agency.name, "fee": agency.fee, "inventory_fee": agency.inventory_fee},
        "agency_problem": agency_problem,
        "address": official_lease.address_of(home),
        "answers": kept.get("answers") or _answers_to_start(home, lease),
        "rooms": official_lease.rooms_to_let(home, (kept.get("answers") or {}).get("room")),
        "annexes": [kind for kind in kept.get("annexes", {}) if kind in ANNEXES],
    }


class PreviewRequest(BaseModel):
    application_id: Optional[UUID] = None
    lease_id: Optional[UUID] = None
    terms: dict
    annexes: List[str] = []  # the diagnostics already chosen, by name


@router.post("/official/preview")
@limiter.limit("60/hour")
async def preview_lease(body: PreviewRequest, request: Request,  # noqa: ARG001 (consumed by @limiter)
                        landlord: User = Depends(_checked_landlord), db: AsyncSession = Depends(get_db)):
    """A copy marked "PROJET", with what is still missing. Nothing is saved."""
    _, home, tenant, _ = await _deal(db, landlord, body.application_id, body.lease_id)
    terms = _read_terms(body.terms)
    agency = await _agency_for(db, home, landlord)
    draft = official_lease.write(terms, home, landlord.full_name, tenant.full_name, {}, draft=True, agency=agency)
    return {"pdf": base64.b64encode(draft.pdf).decode(),
            "missing": official_lease.reasons_against(terms, home, agency),
            "reports_missing": [ANNEXES[kind] for kind in missing_reports(terms, body.annexes)]}


def _refuse_if_too_heavy(size: int) -> None:
    if size > MAX_ANNEXES_MB * 1024 * 1024:
        raise _refuse([f"Les annexes dépassent {MAX_ANNEXES_MB} Mo au total."])


async def _read_annexes(kinds: List[str], files: List[UploadFile]) -> dict[str, bytes]:
    if len(kinds) != len(files) or len(set(kinds)) != len(kinds) or set(kinds) - ANNEXES.keys():
        raise _refuse(["La liste des annexes est incorrecte."])
    _refuse_if_too_heavy(sum(file.size or 0 for file in files))
    read = {}
    for kind, file in zip(kinds, files):
        read[kind] = await file.read()
        try:
            check_annex(read[kind])
        except AnnexError as error:
            raise _refuse([f"{ANNEXES[kind]} : {error}"], [kind]) from error
    return read


async def _store(content: bytes, name: str, lease_id: UUID) -> str:
    stored = await storage.upload_file(BytesIO(content), filename=f"{name}.pdf", content_type="application/pdf",
                                       folder=f"leases/{lease_id}")
    return stored["key"]


async def _drop(keys) -> None:
    for key in filter(None, keys):
        try:
            await storage.delete_file(key)
        except Exception:
            logger.warning("Could not delete a replaced lease file", exc_info=True)


async def _pin(lease: Lease, terms: LeaseTerms, home: Property, landlord: User, tenant: User,
               new: dict[str, bytes], kept: dict[str, str], agency: Optional[AgencyParty]) -> list[str]:
    """Write the lease, make it the file to sign, and return the files it replaces."""
    if terms.start_date < utcnow().date():
        raise _refuse(["La date de début est déjà passée."], ["start_date"])
    if not tenant.identity_verified:
        raise _refuse(["Le locataire doit d'abord faire contrôler son identité : son nom figure dans le bail."])

    before = {lease.pdf_path, *((lease.terms or {}).get("annexes") or {}).values()}
    try:
        annexes = {**{kind: await storage.download_file(key) for kind, key in kept.items()}, **new}
    except StorageUnavailableError as error:
        raise HTTPException(status_code=503, detail="Les annexes sont momentanément indisponibles. Réessayez.") from error
    annexes = {kind: content for kind, content in annexes.items() if content}
    _refuse_if_too_heavy(sum(map(len, annexes.values())))  # those kept from before count too
    new, annexes = {NOTICE: notice_pdf(), **new}, {NOTICE: notice_pdf(), **annexes}
    written = official_lease.write(terms, home, landlord.full_name, tenant.full_name, annexes, draft=False,
                                   agency=agency)
    if written.pdf is None:
        raise _refuse(written.blocking)

    stored: dict[str, str] = {}
    try:
        for kind, content in new.items():
            stored[kind] = await _store(content, kind, lease.id)
        lease.pdf_path = await _store(written.pdf, "bail", lease.id)
    except Exception as error:
        logger.exception("Lease storage failed")
        await _drop(stored.values())
        raise HTTPException(status_code=503, detail="Le bail n'a pas pu être enregistré. Réessayez.") from error

    lease.start_date, lease.lease_type = terms.start_date, terms.lease_type
    lease.rent_amount, lease.charges_amount, lease.deposit_amount = terms.rent, terms.charges, terms.deposit
    files = {kind: stored.get(kind) or kept[kind] for kind in annexes}
    lease.terms = {"answers": terms.model_dump(mode="json"), "annexes": files,
                   "hashes": {kind: esign.compute_document_hash(content) for kind, content in annexes.items()},
                   "missing": missing_reports(terms, annexes)}
    lease.template_version = CURRENT_TEMPLATE_VERSION
    lease.document_hash, lease.document_source = esign.compute_document_hash(written.pdf), "generated"
    # A new file is a new signing round: nobody has signed this one.
    lease.signature_data = {"esign_audit": [], "legality": {"status": esign.LEGALITY_STATUS_OFFICIAL_MODEL}}
    lease.landlord_signature = lease.tenant_signature = lease.esign_manifest = None
    lease.status = "awaiting_signatures"
    return list(before - {*files.values()})


@router.post("/official", status_code=201)
@limiter.limit("20/hour")
async def create_official_lease(
    request: Request,  # noqa: ARG001 (consumed by @limiter)
    application_id: UUID = Form(...), terms: str = Form(..., max_length=20_000),
    kinds: List[str] = Form([]), files: List[UploadFile] = File([]),
    landlord: User = Depends(_checked_landlord), db: AsyncSession = Depends(get_db),
):
    """Write the lease and open it for signature. The diagnostics may follow (`/files/{kind}`)."""
    answers, new = _read_terms(terms), await _read_annexes(kinds, files)
    application, home, tenant, _ = await _deal(db, landlord, application_id, None, lock=True)
    agency = await _agency_for(db, home, landlord)
    lease = Lease(property_id=home.id, landlord_id=landlord.id, tenant_id=tenant.id, start_date=answers.start_date,
                  rent_amount=answers.rent, deposit_amount=answers.deposit, charges_amount=answers.charges,
                  lease_type=answers.lease_type, deposit_due=home.deposit_due)
    db.add(lease)
    await db.flush()
    await _pin(lease, answers, home, landlord, tenant, new, {}, agency)
    application.status = "lease_created"
    await db.commit()
    lease_id, tenant_id = lease.id, tenant.id
    await tell_quietly(db, "notify_lease_ready_to_sign", tenant_id, lease_id)
    await db.refresh(lease)
    await post_lease_ready_message(db, lease)
    return {"lease_id": lease_id}


@router.put("/official/{lease_id}")
@limiter.limit("20/hour")
async def correct_lease(
    lease_id: UUID, request: Request,  # noqa: ARG001 (consumed by @limiter)
    terms: str = Form(..., max_length=20_000), keep: List[str] = Form([]),
    kinds: List[str] = Form([]), files: List[UploadFile] = File([]),
    landlord: User = Depends(_checked_landlord), db: AsyncSession = Depends(get_db),
):
    """Replace the lease until both have signed it. A signature already given is cleared."""
    answers, new = _read_terms(terms), await _read_annexes(kinds, files)
    _, home, tenant, lease = await _deal(db, landlord, None, lease_id, lock=True)
    agency = await _agency_for(db, home, landlord)
    stored = (lease.terms or {}).get("annexes") or {}
    kept = {kind: key for kind, key in stored.items() if kind in keep and kind not in new}
    replaced = await _pin(lease, answers, home, landlord, tenant, new, kept, agency)
    tenant_id = tenant.id
    await db.commit()
    await _drop(replaced)
    await tell_quietly(db, "notify_lease_corrected", tenant_id, lease_id)
    return {"lease_id": lease_id}


@router.post("/{lease_id}/cancel")
async def cancel_lease(lease_id: UUID, landlord: User = Depends(_checked_landlord), db: AsyncSession = Depends(get_db)):
    """Drop a lease that both have not signed. The application goes back to accepted."""
    application, _, tenant, lease = await _deal(db, landlord, None, lease_id, lock=True)
    files = [lease.pdf_path, *((lease.terms or {}).get("annexes") or {}).values()]
    lease.status, application.status = "cancelled", "approved"
    lease.pdf_path = lease.document_hash = lease.terms = lease.signature_data = None
    lease.landlord_signature = lease.tenant_signature = None
    application_id, tenant_id = application.id, tenant.id
    await db.commit()
    await _drop(files)
    await tell_quietly(db, "notify_lease_cancelled", tenant_id, lease_id)
    return {"application_id": application_id}
