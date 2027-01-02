"""The layout of the inventory: what an unfurnished home, a furnished one and a move-out show."""

from types import SimpleNamespace

import pytest

from app.models.inventory import InventoryType, ItemCondition
from app.services import inventory_document


def _item(key, name, condition=ItemCondition.GOOD, quantity=None, notes="", room="kitchen", entry=None):
    return SimpleNamespace(id=key, category=room, name=name, condition=condition, quantity=quantity, notes=notes,
                           photos=[], entry_item_id=entry)


def _report(items, kind=InventoryType.MOVE_IN, lease_type="meuble"):
    home = SimpleNamespace(by_agency=False)
    lease = SimpleNamespace(property=home, terms={}, lease_type=lease_type, landlord=SimpleNamespace(full_name="Priya Sharma"),
                            tenant=SimpleNamespace(full_name="Łukasz Mehta <b>"))
    return SimpleNamespace(type=kind, lease=lease, items=items, details={"no_meters": True, "keys": [{"what": "<i>Clé", "count": 0}]})


@pytest.fixture(autouse=True)
def _address(monkeypatch):
    monkeypatch.setattr(inventory_document, "address_of", lambda home: "12 rue Kervégan, 44000 Nantes")


def test_the_furniture_has_its_own_list_with_a_number():
    html = inventory_document._report_html(_report([_item(1, "floor"), _item(2, "oven", quantity=1), _item(3, "desk")]), None, {})
    home, furniture = html.split("Inventaire et état du mobilier")
    assert "et inventaire du mobilier</h1>" in home and "Sol" in home and "Four" not in home
    assert "<td>Four</td><td>1</td><td>Bon état</td>" in furniture and "<td>Bureau</td><td>Non indiqué</td>" in furniture
    assert "<b>" not in furniture and "&lt;b&gt;" in home and "&lt;i&gt;Clé" in home and "<td>0</td>" in home


def test_an_unfurnished_home_has_no_furniture_list():
    html = inventory_document._report_html(_report([_item(1, "floor")], lease_type="vide"), None, {})
    assert "mobilier" not in html


def test_what_changed_since_the_move_in_is_in_bold():
    entry = _report([_item(1, "floor", notes="Parquet"), _item(2, "oven", quantity=2), _item(3, "walls")])
    now = _report([_item(11, "floor", ItemCondition.DAMAGED, entry=1), _item(12, "oven", quantity=1, entry=2),
                   _item(13, "walls", entry=3)], InventoryType.MOVE_OUT)
    html = inventory_document._report_html(now, entry, {})
    assert "<td>Bon état - Parquet</td><td><b>Dégradé ou hors service</b></td>" in html
    assert "<td>2 - Bon état</td><td><b>1 - Bon état</b></td>" in html
    assert "<td>Murs</td><td>Bon état</td><td>Bon état</td>" in html and "vétusté" in html


def test_a_room_is_never_cut_in_two_and_a_long_one_still_prints_whole():
    rooms = [_item(f"{r}-{n}", name, room=f"Pièce {r}") for r in range(9) for n, name in enumerate(("floor", "walls", "ceiling", "electrics"))]
    long = [_item(f"x{n}", "floor", notes=f"ligne {n}", room="Grande pièce") for n in range(90)]
    pages = [page.get_text() for page in inventory_document._pages(inventory_document._report_html(_report(rooms + long), None, {}))]
    for r in range(9):
        page = next(p for p in pages if f"Pièce {r}\n" in p)
        assert "Prises, interrupteurs" in page.split(f"Pièce {r}\n")[1].split("Pièce")[0]
    assert all(f"ligne {n}\n" in "".join(pages) for n in range(90))


def test_a_hidden_character_or_an_endless_word_loses_nothing():
    items = [_item(1, "floor", notes="ray\x01ure \x00 ici"), _item(2, "walls", notes="x" * 400), _item(3, "oven", quantity=7)]
    report = _report(items)
    report.details["remarks"] = "avant \x02 après"
    with inventory_document._pages(inventory_document._report_html(report, None, {})) as doc:
        text = "".join(page.get_text() for page in doc)
        right = max(word[2] for page in doc for word in page.get_text("words"))
    for part in ("ray ure", "ici", "Four", "avant", "après", "Après la signature", "10 jours"):
        assert part in text, part
    assert text.count("x") >= 400 and right <= 595


def test_a_hidden_character_in_a_request_loses_nothing_in_the_signed_copy():
    report = _report([_item(1, "floor")])
    report.manifest = {"signatures": [{"party": "tenant", "display_name": "Łukasz\x01 Mehta", "signed_at": "2027-01-02T10:00:00+00:00"}],
                       "disclaimer": "Note", "document_hash": "a" * 64, "manifest_id": "id-1"}
    asked = {"asked_at": "2027-01-02T10:00:00+00:00", "answered_at": None, "heating": False, "accepted": False}
    report.additions = [{**asked, "text": "fuite\x01 ici", "reason": "non\x02 <b>"}, {**asked, "text": "second", "reason": ""}]
    with inventory_document._pages("<h1>x</h1>") as first:
        copy = inventory_document.signed_copy(report, first.tobytes())
    with inventory_document.fitz.open(stream=copy, filetype="pdf") as doc:
        text = "".join(page.get_text() for page in doc)
    for part in ("Mehta", "id-1", "ici", "<b>", "second"):
        assert part in text, part


def test_endless_words_in_every_column_stay_on_the_page():
    word = "W" * 120
    entry = _report([_item(1, word, notes=word, room=word, quantity=1)])
    now = _report([_item(2, word, ItemCondition.DAMAGED, notes=word, room=word, quantity=1, entry=1)], InventoryType.MOVE_OUT)
    with inventory_document._pages(inventory_document._report_html(now, entry, {})) as doc:
        assert max(found[2] for page in doc for found in page.get_text("words")) <= 560
