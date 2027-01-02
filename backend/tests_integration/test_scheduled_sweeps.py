"""
The scheduled clean-ups as the embedded Celery worker runs them: in a fresh
process that has not imported the web app, one task call after another, each in
its own event loop. Production logs (2026-10-21) showed every run failing, first
on a model that was never imported, then on connections bound to an earlier loop.
"""

import json
import os
import subprocess
import sys
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import update

from app.core.timeutils import naive_utcnow, utcnow
from app.models.application import Application
from app.models.user import User
from app.models.visits_and_leases import Lease
from tests_integration.conftest import auth, make_application, make_property, make_user
from tests_integration.test_inventories import _signed_lease

BACKEND = Path(__file__).resolve().parents[1]


def _run_in_worker_process(task_name: str, times: int = 2) -> list[dict]:
    """Call a task `times` times in a new interpreter, as the worker would."""
    code = (
        "import json\n"
        f"from app.workers.tasks import {task_name} as task\n"
        f"for _ in range({times}):\n"
        "    print(json.dumps(task()))\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=BACKEND,
        env={**os.environ},
        capture_output=True,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stderr[-3000:]
    return [json.loads(line) for line in result.stdout.strip().splitlines() if line.startswith("{")]


def test_identity_sweep_runs_again_and_again_in_a_fresh_process():
    runs = _run_in_worker_process("purge_stale_identity_docs_task")
    assert len(runs) == 2
    assert all(set(r) == {"objects_deleted", "pointers_cleared"} for r in runs)


@pytest.mark.asyncio
async def test_identity_sweep_strips_stored_guarantor_file_references(sessionmaker_):
    """Entries from when guarantor files were stored keep only their type and date."""
    tenant = await make_user(sessionmaker_, role="tenant")
    old_entry = {
        "document_type": "payslip",
        "filename": "fiche_paie_jean_dupont.pdf",
        "file_url": "https://cdn.example/verification/guarantor/u/pay.pdf",
        "storage_key": "verification/guarantor/u/pay.pdf",
        "uploaded_at": "2026-07-01T10:00:00",
    }
    async with sessionmaker_() as s:
        user = await s.get(User, tenant.id)
        user.guarantor_type = "physical"
        user.guarantor_data = {"files": [old_entry], "assurance": "DOCUMENT_SUBMITTED"}
        await s.commit()

    visale = await make_user(sessionmaker_, role="tenant")
    async with sessionmaker_() as s:
        user = await s.get(User, visale.id)
        user.guarantor_type = "visale"
        user.guarantor_data = {
            "storage_key": "verification/guarantor/v/cert.pdf",
            "file_url": "https://cdn.example/verification/guarantor/v/cert.pdf",
            "assurance": "MEDIUM",
        }
        await s.commit()

    runs = _run_in_worker_process("purge_stale_identity_docs_task")

    assert runs[0]["pointers_cleared"] >= 2
    async with sessionmaker_() as s:
        user = await s.get(User, tenant.id)
        assert user.guarantor_data == {
            "files": [{"document_type": "payslip", "uploaded_at": "2026-07-01T10:00:00"}],
            "assurance": "DOCUMENT_SUBMITTED",
        }
        assert (await s.get(User, visale.id)).guarantor_data == {"assurance": "MEDIUM"}


@pytest.mark.asyncio
async def test_application_purge_deletes_only_old_rejected_or_withdrawn(sessionmaker_):
    landlord = await make_user(sessionmaker_, role="landlord")
    prop = await make_property(sessionmaker_, landlord, status="active")
    # One application per tenant and listing (uq_application_tenant_property).
    old_rejected, old_withdrawn, recent_rejected, old_pending = [
        await make_application(sessionmaker_, await make_user(sessionmaker_, role="tenant"), prop)
        for _ in range(4)
    ]
    long_ago = naive_utcnow() - timedelta(days=31)
    async with sessionmaker_() as s:
        for app_id, status, when in [
            (old_rejected.id, "rejected", long_ago),
            (old_withdrawn.id, "withdrawn", long_ago),
            (recent_rejected.id, "rejected", naive_utcnow() - timedelta(days=2)),
            (old_pending.id, "pending", long_ago),
        ]:
            await s.execute(update(Application).where(Application.id == app_id).values(status=status, updated_at=when))
        await s.commit()

    runs = _run_in_worker_process("purge_stale_applications_task")

    assert runs[0]["purged_applications_count"] >= 2
    assert runs[1] == {"purged_applications_count": 0}
    async with sessionmaker_() as s:
        assert await s.get(Application, old_rejected.id) is None
        assert await s.get(Application, old_withdrawn.id) is None
        assert await s.get(Application, recent_rejected.id) is not None
        assert await s.get(Application, old_pending.id) is not None


def test_the_clean_ups_and_summaries_are_scheduled():
    from app.workers.celery_app import celery_app

    tasks = {entry["task"] for entry in celery_app.conf.beat_schedule.values()}
    assert tasks == {
        "app.workers.tasks.purge_stale_identity_docs_task",
        "app.workers.tasks.purge_stale_applications_task",
        "app.workers.tasks.send_notification_summaries_task",
        "app.workers.tasks.close_expired_agencies_task",
        "app.workers.tasks.erase_old_bank_details_task",
    }


@pytest.mark.asyncio
async def test_bank_details_go_60_days_after_the_lease_starts(client):
    """The dates marked stay, and a recent lease keeps its account."""
    record = {"iban": "FR1420041010050500013M02606", "holder": "Camille Exemple", "name_matches": True,
              "step_up": {"digest": "x"}, "rent": {"paid_at": "2027-01-02T10:00:00+00:00"}}
    leases = {}
    for days in (61, 60):
        landlord, _, lease_id = await _signed_lease(client)
        async with client._sessionmaker() as s:
            lease = await s.get(Lease, lease_id)
            lease.start_date, lease.first_payment = utcnow().date() - timedelta(days=days), record
            await s.commit()
        leases[days] = (landlord, lease_id)
    assert _run_in_worker_process("erase_old_bank_details_task") == [{"erased": 1}, {"erased": 0}]
    async with client._sessionmaker() as s:
        kept = {days: (await s.get(Lease, lease_id)).first_payment for days, (_, lease_id) in leases.items()}
    assert kept == {61: {"rent": record["rent"]}, 60: record}

    landlord, lease_id = leases[61]
    url = f"/leases/{lease_id}/first-payment"
    shown = (await client.get(url, headers=auth(landlord))).json()
    assert shown["closed"] and not shown["can_change"] and shown["bank"] is None
    r = await client.post(f"{url}/code", headers=auth(landlord), json={"iban": record["iban"], "holder": "A B"})
    assert (r.status_code, r.json()["detail"]) == (409, "payment_closed")
