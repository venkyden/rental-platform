"""A lease may be written and signed before its reports are in; the landlord adds them later. Once both
have signed, the copy they download shows both signatures."""

import base64
import hashlib

import fitz
from sqlalchemy import func, select

from app.models.messages import Message
from tests_integration.conftest import auth
from tests_integration.test_lease_file import codes, files  # noqa: F401 (fixtures)
from tests_integration.test_official_leases import DPE, ERP, _create, _read, _setup, _sign


def _drawing():
    picture = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 40, 20))
    picture.clear_with(120)
    return "data:image/png;base64," + base64.b64encode(picture.tobytes("png")).decode()


async def _add(client, user, lease_id, kind, content):
    return await client.post(f"/leases/{lease_id}/files/{kind}", headers=auth(user), files={"file": ("x.pdf", content, "application/pdf")})


async def test_a_lease_is_signed_first_and_its_reports_follow(client, files, codes):  # noqa: F811
    landlord, tenant, _, application = await _setup(client)
    lease_id = (await _create(client, landlord, application, annexes={})).json()["lease_id"]
    content, text = await _read(client, tenant, lease_id)
    assert "Pas encore joints au jour de ce bail" in text
    async with client._sessionmaker() as s:
        assert await s.scalar(select(func.count()).select_from(Message).where(Message.message_type == "lease_generated")) == 1

    async def missing():
        return (await client.get(f"/esign/leases/{lease_id}/status", headers=auth(tenant))).json()["reports_missing"]

    assert await missing() == ["dpe", "erp"]
    assert (await _add(client, landlord, lease_id, "dpe", DPE)).status_code == 201
    await _sign(client, tenant, lease_id, codes, content)
    assert (await _read(client, tenant, lease_id))[0] == content  # nothing added until both have signed
    await _sign(client, landlord, lease_id, codes, content, typed_name=None, signature_image=_drawing())
    copy, text = await _read(client, tenant, lease_id)
    assert copy != content and landlord.full_name in text
    with fitz.open(stream=copy) as doc:
        last = doc[-1]
        assert "Signatures" in last.get_text() and "Test" in last.get_text() and len(last.get_images()) == 1
        assert hashlib.sha256(content).hexdigest()[:32] in last.get_text()
    r = await client.get(f"/leases/{lease_id}/download?original=true", headers=auth(tenant))
    assert r.content == content

    # After both signatures the last report can still come in; the signed lease stays the same.
    assert (await _add(client, tenant, lease_id, "erp", ERP)).status_code in (403, 404)
    assert (await _add(client, landlord, lease_id, "erp", b"not a pdf")).status_code == 422
    assert (await _add(client, landlord, lease_id, "erp", ERP)).status_code == 201
    assert (await _add(client, landlord, lease_id, "erp", DPE)).status_code == 409  # no silent replacement
    assert await missing() == []
    assert (await client.get(f"/leases/{lease_id}/files/erp", headers=auth(tenant))).content == ERP
    assert (await client.get(f"/leases/{lease_id}/download?original=true", headers=auth(tenant))).content == content
    assert "A document was added to your lease" in (await client.get("/notifications?language=en", headers=auth(tenant))).text
