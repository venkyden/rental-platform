"""A lease may be written before its reports are in; nobody signs it until they are. Once both
have signed, the copy they download shows both signatures."""

import base64
import hashlib

import fitz
from sqlalchemy import func, select

from app.models.messages import Message
from tests_integration.conftest import auth
from tests_integration.test_lease_file import codes, files  # noqa: F401 (fixtures)
from tests_integration.test_official_leases import DPE, ERP, _create, _form, _read, _setup, _sign, _terms


def _drawing():
    picture = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 40, 20))
    picture.clear_with(120)
    return "data:image/png;base64," + base64.b64encode(picture.tobytes("png")).decode()


async def test_a_lease_without_its_reports_can_be_read_but_not_signed(client, files, codes):  # noqa: F811
    landlord, tenant, _, application = await _setup(client)
    lease_id = (await _create(client, landlord, application, annexes={})).json()["lease_id"]
    content, text = await _read(client, tenant, lease_id)
    assert "À joindre avant la signature" in text
    assert (await client.get(f"/esign/leases/{lease_id}/status", headers=auth(tenant))).json()["reports_missing"] == ["dpe", "erp"]
    read = {"document_hash": hashlib.sha256(content).hexdigest()}
    for path, body in (("sign-code", read), ("sign", {**read, "typed_name": "Test", "consent": True, "code": "123456"})):
        r = await client.post(f"/esign/leases/{lease_id}/{path}", headers=auth(tenant), json=body)
        assert r.status_code == 409 and "ERP" in r.json()["detail"]
    assert "ready" not in (await client.get("/notifications?language=en", headers=auth(tenant))).text

    # With both reports in, the tenant is told once and both can sign.
    r = await client.put(f"/leases/official/{lease_id}", headers=auth(landlord), **_form(_terms(), {"dpe": DPE, "erp": ERP}))
    assert r.status_code == 200, r.text
    async with client._sessionmaker() as s:
        assert await s.scalar(select(func.count()).select_from(Message).where(Message.message_type == "lease_generated")) == 1
    content, _ = await _read(client, tenant, lease_id)
    await _sign(client, tenant, lease_id, codes, content)
    assert (await _read(client, tenant, lease_id))[0] == content  # nothing added until both have signed
    await _sign(client, landlord, lease_id, codes, content, typed_name=None, signature_image=_drawing())
    copy, text = await _read(client, tenant, lease_id)
    assert copy != content and landlord.full_name in text and read["document_hash"][:32] not in text
    with fitz.open(stream=copy) as doc:
        last = doc[-1]
        assert "Signatures" in last.get_text() and "Test" in last.get_text() and len(last.get_images()) == 1
        assert hashlib.sha256(content).hexdigest()[:32] in last.get_text()
    r = await client.get(f"/leases/{lease_id}/download?original=true", headers=auth(tenant))
    assert r.content == content
