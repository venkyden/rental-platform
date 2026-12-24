"""A person as guarantor: their papers are read, compared, then forgotten."""
from datetime import timedelta
from unittest.mock import AsyncMock, patch

import pytest

from app.core.timeutils import naive_utcnow
from app.models.application import Application
from app.models.property import Property
from app.models.user import User
from tests_integration.conftest import auth, make_application, make_property, make_user
from tests_integration.test_scheduled_sweeps import _run_in_worker_process

pytestmark = pytest.mark.asyncio

NAMES = ["Vikas Mehta"]


def _papers():
    today = naive_utcnow().date()
    month = today.replace(day=1)
    months = []
    for _ in range(3):
        month = (month - timedelta(days=1)).replace(day=1)
        months.append(month.strftime("%Y-%m"))
    return [
        {"kind": "passport", "names": NAMES, "expires": f"{today.year + 3}-01-01"},
        {"kind": "rent_receipt", "names": NAMES, "issued": today.isoformat()},
        {"kind": "tax_notice", "names": NAMES, "year": today.year - 1},
        *({"kind": "payslip", "names": NAMES, "month": m, "amount": 3000} for m in months),
        {"kind": "bank_details", "names": NAMES},
    ]


async def _send(client, user, papers, consent="true"):
    answer = {"papers": papers} if papers is not None else None
    with patch("app.services.employment.employment_service.read_json", AsyncMock(return_value=answer)) as reader:
        r = await client.post(
            "/verification/guarantor/papers", headers=auth(user), data={"consent": consent},
            files={"file": ("papers.pdf", b"%PDF-1.4 x", "application/pdf")},
        )
    return r, reader


async def _student(client, **fields):
    sm = client._sessionmaker
    user = await make_user(sm, "tenant")
    async with sm() as s:
        u = await s.get(User, user.id)
        for k, v in fields.items():
            setattr(u, k, v)
        await s.commit()
    r = await client.post("/verification/guarantor/init", headers=auth(user), json={"guarantor_type": "physical"})
    assert r.status_code == 200
    return user


async def _stored(client, user):
    async with client._sessionmaker() as s:
        return await s.get(User, user.id)


async def test_one_file_with_everything_is_checked_then_forgotten(client):
    student = await _student(client)
    r, _ = await _send(client, student, _papers())
    assert r.status_code == 200, r.text
    assert r.json() == {
        "found": ["identity", "address", "income", "tax"], "missing": [],
        "refused": [{"kind": "bank_details", "code": "not_needed"}],
    }
    user = await _stored(client, student)
    assert user.guarantor_status == "verified" and user.trust_score == 65
    assert user.guarantor_data["monthly_income"] == 3000
    assert "papers" not in user.guarantor_data and "Mehta" not in str(user.guarantor_data)

    status = await client.get("/verification/status", headers=auth(student))
    assert "3000" not in status.text and "monthly_income" not in status.text


async def test_an_unfinished_file_is_kept_when_the_student_comes_back(client):
    student = await _student(client)
    r, _ = await _send(client, student, _papers()[:2])
    assert r.json()["missing"] == ["income", "tax"]
    await client.post("/verification/guarantor/init", headers=auth(student), json={"guarantor_type": "physical"})
    status = await client.get("/verification/status", headers=auth(student))
    assert status.json()["guarantor_data"]["missing"] == ["income", "tax"]
    assert "Mehta" not in status.text  # what was read stays on the server
    r, _ = await _send(client, student, _papers()[2:])
    assert r.json()["missing"] == []


async def test_nothing_is_read_without_the_guarantors_agreement(client):
    student = await _student(client)
    r, reader = await _send(client, student, _papers(), consent="false")
    assert r.status_code == 400
    reader.assert_not_awaited()


async def test_a_file_that_adds_nothing_changes_nothing(client):
    student = await _student(client)
    r, _ = await _send(client, student, [{"kind": "lease", "names": NAMES}])
    assert r.json()["refused"] == [{"kind": "lease", "code": "not_needed"}]
    user = await _stored(client, student)
    assert user.guarantor_status == "unverified" and user.guarantor_data is None
    r, _ = await _send(client, student, None)
    assert r.status_code == 422 and r.json()["detail"]["code"] == "unavailable"


async def test_no_papers_are_added_once_a_guarantee_is_checked_or_removed(client):
    student = await _student(client)
    await _send(client, student, _papers())
    r, _ = await _send(client, student, _papers())
    assert r.status_code == 409
    await client.delete("/verification/guarantor", headers=auth(student))
    r, _ = await _send(client, student, _papers())
    assert r.status_code == 409
    assert (await _stored(client, student)).trust_score == 50


async def _landlord_sees(client, landlord):
    r = await client.get("/applications/received", headers=auth(landlord))
    assert "3000" not in r.text and "monthly_income" not in r.text
    return r.json()[0]["tenant"]


async def _set_rent(client, prop, rent, charges=0, included=False):
    async with client._sessionmaker() as s:
        p = await s.get(Property, prop.id)
        p.monthly_rent, p.charges, p.charges_included = rent, charges, included
        await s.commit()


@pytest.mark.parametrize("applied_first", [True, False])
async def test_landlords_see_three_times_the_rent_but_cannot_search_for_the_income(client, applied_first):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    async with sm() as s:
        (await s.get(User, landlord.id)).identity_verified = True
        await s.commit()
    prop = await make_property(sm, landlord, status="active")
    await _set_rent(client, prop, 900, 100)
    student = await _student(client, bio="Master's student")
    if applied_first:
        await make_application(sm, student, prop)
        assert (await _landlord_sees(client, landlord))["guarantor_income_covers"] is None
    await _send(client, student, _papers())
    if not applied_first:
        r = await client.post("/applications", headers=auth(student), json={"property_id": str(prop.id)})
        assert r.status_code == 201, r.text

    seen = await _landlord_sees(client, landlord)
    assert seen["guarantor_income_covers"] == "yes"
    assert seen["guarantor_checked_on"] == naive_utcnow().date().isoformat()
    assert seen["guarantee_sign_by"] is None
    # Editing the rent never gives a new answer about the income.
    await _set_rent(client, prop, 901, 100)
    assert (await _landlord_sees(client, landlord))["guarantor_income_covers"] == "unknown"
    await _set_rent(client, prop, 5000)
    assert (await _landlord_sees(client, landlord))["guarantor_income_covers"] == "unknown"
    await _set_rent(client, prop, 1000, 100, included=True)
    assert (await _landlord_sees(client, landlord))["guarantor_income_covers"] == "yes"


async def test_a_file_nobody_finishes_is_forgotten_after_a_month(client):
    student, recent = await _student(client), await _student(client)
    for user in (student, recent):
        await _send(client, user, _papers()[:2])
    async with client._sessionmaker() as s:
        u = await s.get(User, student.id)
        u.guarantor_data = {**u.guarantor_data, "started_at": (naive_utcnow() - timedelta(days=31)).isoformat()}
        await s.commit()
    _run_in_worker_process("purge_stale_identity_docs_task")
    forgotten = await _stored(client, student)
    assert (forgotten.guarantor_type, forgotten.guarantor_status, forgotten.guarantor_data) == (None, "unverified", None)
    assert len((await _stored(client, recent)).guarantor_data["papers"]) == 2


async def test_a_name_is_needed_and_changing_it_starts_the_papers_again(client):
    nameless = await _student(client, full_name="")
    r, reader = await _send(client, nameless, _papers())
    assert r.status_code == 422
    reader.assert_not_awaited()

    student = await _student(client)
    await _send(client, student, _papers()[:2])
    r = await client.patch("/auth/me", headers=auth(student), json={"full_name": "Vikas Mehta"})
    assert r.status_code == 200, r.text
    user = await _stored(client, student)
    assert user.guarantor_data is None and user.guarantor_status == "unverified"
    r, _ = await _send(client, student, _papers())
    assert "own_paper" in {x["code"] for x in r.json()["refused"]}


async def test_the_answer_goes_with_the_guarantor(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    student = await _student(client)
    app = await make_application(sm, student, await make_property(sm, landlord, status="active"))
    rejected = await make_application(sm, student, await make_property(sm, landlord, status="active"), status="rejected")

    async def kept(a):
        async with sm() as s:
            return (await s.get(Application, a.id)).snapshot_data

    await _send(client, student, _papers())
    assert (await kept(app))["guarantor_income"]["answer"] == "yes"
    assert not await kept(rejected)
    await client.delete("/verification/guarantor", headers=auth(student))
    assert not await kept(app)


async def _send_while(client, user, change, path="papers"):
    """Something else happens to the account while the file is being read."""
    from app.services.guarantor_compliance import GuarantorCertData

    async def read(*_, **__):
        await change()
        return {"papers": _papers()} if path == "papers" else GuarantorCertData(
            cert_id="V1", guaranteed_amount=None, validity_date=naive_utcnow().date() + timedelta(days=30),
            tenant_name="Tenant User", document_kind="visale", rent_limits={"elsewhere": 500.0})

    method = "read_json" if path == "papers" else "extract_guarantor_cert"
    with patch(f"app.services.employment.employment_service.{method}", AsyncMock(side_effect=read)):
        return await client.post(
            f"/verification/guarantor/{path}", headers=auth(user), data={"consent": "true"},
            files={"file": ("p.pdf", b"%PDF-1.4 x", "application/pdf")})


@pytest.mark.parametrize("path", ["papers", "visale"])
async def test_nothing_is_saved_on_an_account_deleted_meanwhile(client, path):
    student = await _student(client)

    async def delete_account():
        async with client._sessionmaker() as s:
            u = await s.get(User, student.id)
            u.is_active, u.guarantor_status, u.guarantor_data = False, "deleted", None
            await s.commit()

    r = await _send_while(client, student, delete_account, path)
    assert r.status_code == 409
    assert (await _stored(client, student)).guarantor_data is None


async def test_the_score_goes_up_once_when_two_checks_end_together(client):
    student = await _student(client)

    async def other_check_ends():
        async with client._sessionmaker() as s:
            u = await s.get(User, student.id)
            u.guarantor_type, u.guarantor_status, u.trust_score = "visale", "verified", 65
            await s.commit()

    r = await _send_while(client, student, other_check_ends, "visale")
    assert r.status_code == 200, r.text
    assert (await _stored(client, student)).trust_score == 65
