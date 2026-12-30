"""
Reads the file an agency fills in to add or update many homes at once: one line per home, as Excel
saves it (";" or ",", accents, "540,50", "31/01/2027"). Each line then passes the same
rules as a home typed in the form.
"""

import csv
import io
import re
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Callable, NamedTuple, Optional

from pydantic import ValidationError

from app.models.property_schemas import PropertyCreate
from app.services.agency_rules import charges_problem, fee_problem

MAX_LINES = 200


class FileProblem(ValueError):
    """The file as a whole can't be read; `code` is explained on the page."""

    def __init__(self, code: str, columns: Optional[list[str]] = None):
        super().__init__(code)
        self.code, self.columns = code, columns or []


def _text(limit: int) -> Callable[[str], str]:
    def read(value: str) -> str:
        if len(value) > limit:
            raise ValueError("too_long")
        return value
    return read


def _number(value: str) -> Decimal:
    try:
        number = Decimal(re.sub(r"[\s€]", "", value).replace(",", "."))
    except InvalidOperation as error:
        raise ValueError("number") from error
    if not number.is_finite() or abs(number) >= 100_000:
        raise ValueError("number")
    return number


def _whole(value: str) -> int:
    number = _number(value)
    if number != number.to_integral_value():
        raise ValueError("whole")
    return int(number)


def _date(value: str):
    for shape in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(value, shape).date()
        except ValueError:
            continue
    raise ValueError("date")


def _one_of(problem: str, **choices) -> Callable[[str], object]:
    def read(value: str):
        try:
            return choices[value.lower().replace(" ", "_").replace("è", "e").replace("é", "e")]
        except KeyError as error:
            raise ValueError(problem) from error
    return read


@dataclass(frozen=True)
class Column:
    name: str
    field: str
    read: Callable[[str], object]
    example: str
    required: bool = False


class Line(NamedTuple):
    number: int
    reference: str
    home: PropertyCreate


COLUMNS = (
    Column("reference", "agency_reference", _text(50), "A-102", True),
    Column("titre", "title", _text(200), "Studio meublé près du tram", True),
    Column("description", "description", _text(5000), "Studio au calme, refait en 2024."),
    Column("type", "property_type", _one_of("type", appartement="apartment", studio="studio", maison="house",
                                            chambre="room"), "studio", True),
    Column("adresse", "address_line1", _text(200), "12 rue des Essais", True),
    Column("complement_adresse", "address_line2", _text(200), "Bâtiment B"),
    Column("code_postal", "postal_code", _text(20), "44000", True),
    Column("ville", "city", _text(100), "Nantes", True),
    Column("surface_m2", "size_sqm", _number, "20,5", True),
    Column("pieces", "rooms_count", _whole, "1"),
    Column("chambres", "bedrooms", _whole, "1", True),
    Column("salles_de_bain", "bathrooms", _whole, "1"),
    Column("etage", "floor_number", _whole, "2"),
    Column("meuble", "furnished", _one_of("yes_no", oui=True, non=False), "oui", True),
    Column("loyer_hors_charges", "monthly_rent", _number, "540", True),
    Column("charges", "charges", _number, "40"),
    Column("reglement_des_charges", "charges_mode",
           _one_of("charges_mode", provisions="provisions", forfait="forfait", reel="reel"), "provisions"),
    Column("depot_de_garantie", "deposit", _number, "1080"),
    Column("classe_dpe", "dpe_rating", str.upper, "C"),
    Column("consommation_kwh", "dpe_value", _whole, "150"),
    Column("classe_ges", "ges_rating", str.upper, "B"),
    Column("emissions_co2", "ges_value", _whole, "9"),
    Column("annee_construction", "construction_year", _whole, "1998"),
    Column("disponible_le", "available_from", _date, "01/09/2027"),
    Column("zone", "agency_fee_zone", _one_of("zone", tres_tendue="tres_tendue", tendue="tendue", autre="autre"), "tendue"),
    Column("honoraires_locataire", "agency_fee", _number, "200"),
    Column("honoraires_etat_des_lieux", "agency_inventory_fee", _number, "60"),
)
_BY_FIELD = {column.field: column.name for column in COLUMNS}
_FEES = ("agency_fee_zone", "agency_fee", "agency_inventory_fee")


def model_file() -> bytes:
    """The columns and one example. The mark at the start makes Excel read the accents."""
    out = io.StringIO()
    writer = csv.writer(out, delimiter=";")
    writer.writerow([column.name for column in COLUMNS])
    writer.writerow([column.example for column in COLUMNS])
    return out.getvalue().encode("utf-8-sig")


def _table(content: bytes) -> list[tuple[int, dict[str, str]]]:
    """Each filled line with its number in the file."""
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("cp1252", errors="replace")  # Excel's plain "CSV"
    if "\x00" in text:  # an .xlsx or another kind of file
        raise FileProblem("unreadable")
    first = text.split("\n", 1)[0]
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=max(";,\t", key=first.count))
    lines = []
    try:
        names = [name.strip().lower() for name in next(reader, [])]
        missing = [column.name for column in COLUMNS if column.required and column.name not in names]
        if missing:
            raise FileProblem("columns", missing)
        start = reader.line_num + 1
        for cells in reader:
            if any(cell.strip() for cell in cells):
                lines.append((start, {name: cell.strip() for name, cell in zip(names, cells)}))
            if len(lines) > MAX_LINES:
                raise FileProblem("too_many")
            start = reader.line_num + 1
    except csv.Error as error:
        raise FileProblem("unreadable") from error
    if not lines:
        raise FileProblem("empty")
    return lines


def _home(cells: dict[str, str]) -> tuple[Optional[tuple[str, PropertyCreate]], list[tuple[str, str]]]:
    values, wrong = {}, []
    for column in COLUMNS:
        given = cells.get(column.name, "")
        if not given:
            if column.required:
                wrong.append((column.name, "missing"))
            continue
        try:
            values[column.field] = column.read(given)
        except ValueError as error:
            wrong.append((column.name, str(error)))
    if wrong:
        return None, wrong
    try:
        reference = values.pop("agency_reference")
        home = PropertyCreate(**values)
    except ValidationError as error:
        return None, [(_BY_FIELD.get(str(p["loc"][0]) if p["loc"] else "", ""), "refused") for p in error.errors()]
    if any(field in values for field in _FEES):  # a draft may leave them for later, but not half filled in
        if problem := fee_problem(home):
            return None, [("honoraires_locataire", problem)]
    if home.charges_mode and (problem := charges_problem(home)):
        return None, [("reglement_des_charges", problem)]
    return (reference, home), []


def read_homes(content: bytes) -> tuple[list[Line], list[dict]]:
    """The homes, and everything to correct."""
    homes, problems = [], []
    for line, cells in _table(content):
        found, wrong = _home(cells)
        problems += [{"line": line, "column": column, "problem": problem} for column, problem in wrong]
        if found:
            homes.append(Line(line, *found))
    return homes, problems
