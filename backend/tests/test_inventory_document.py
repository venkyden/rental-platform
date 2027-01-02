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
