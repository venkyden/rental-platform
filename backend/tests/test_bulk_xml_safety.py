"""Bulk import refuses XML carrying a DOCTYPE/ENTITY (entity-expansion attacks)."""

import xml.etree.ElementTree as ET

import pytest

from app.routers.bulk import _parse_xml

BOMB = b"""<?xml version="1.0"?>
<!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;&lol;">]>
<properties><property id="1"><title>&lol2;</title></property></properties>"""


def test_doctype_is_refused():
    with pytest.raises(ET.ParseError):
        _parse_xml(BOMB)


def test_lowercase_doctype_is_refused():
    with pytest.raises(ET.ParseError):
        _parse_xml(BOMB.replace(b"DOCTYPE", b"doctype"))


def test_plain_property_list_still_parses():
    root = _parse_xml(b'<properties><property id="7"><title>T2 Nantes</title></property></properties>')
    assert root.find(".//property").get("id") == "7"
