"""What deleting an account changes in the home inventories of the person's leases."""

from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.inventory import Inventory, InventoryStatus
from app.models.visits_and_leases import Lease


async def erase_person(db: AsyncSession, user_id: UUID) -> list[str]:
    """Their address goes. The findings and photos stay: they are the other party's evidence
    too, and so does a file someone signed. Returns the files to delete once this is committed."""
    files = []
    rows = await db.execute(
        select(Inventory, Lease.tenant_id).join(Lease, Inventory.lease_id == Lease.id)
        .where(or_(Lease.tenant_id == user_id, Lease.landlord_id == user_id)).with_for_update(of=Inventory))
    for report, tenant_id in rows:
        theirs = "tenant_new_address" if tenant_id == user_id else "landlord_address"
        report.details = {**(report.details or {}), theirs: ""}
        report.version += 1
        if report.document_key and not (report.signature_landlord or report.signature_tenant):
            files.append(report.document_key)
            report.document_key = report.document_hash = report.step_up = None
            report.status = InventoryStatus.DRAFT
    return files
