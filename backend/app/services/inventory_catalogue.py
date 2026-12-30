"""What a move-in inventory starts from: the home's rooms, and in each the parts the law
wants described (floors, walls, ceilings, equipment, furniture: décret 2016-382).

Rooms and things are stored by key, so that a student reads them in English while the
signed document says them in French. A name that isn't a key is the parties' own words.
"""

from app.models.property import Property
from app.services.walkthrough_catalogue import CATALOGUE, bedroom_count

ROOMS = {
    "entrance": ("Entrée", "Entrance"),
    "living": ("Pièce principale", "Main room"),
    "kitchen": ("Cuisine", "Kitchen"),
    "bedroom": ("Chambre", "Bedroom"),
    "bathroom": ("Salle de bains", "Bathroom"),
    "toilet": ("Toilettes", "Toilet"),
}
PARTS = {
    "floor": ("Sol", "Floor"),
    "walls": ("Murs", "Walls"),
    "ceiling": ("Plafond", "Ceiling"),
    "doors_windows": ("Portes, fenêtres et volets", "Doors, windows and shutters"),
    "electrics": ("Prises, interrupteurs et éclairage", "Sockets, switches and lights"),
    "heating": ("Chauffage", "Heating"),
    "front_door": ("Porte d'entrée et serrure", "Front door and lock"),
    "sink_taps": ("Évier et robinetterie", "Sink and taps"),
    "cupboards": ("Placards et plan de travail", "Cupboards and worktop"),
    "ventilation": ("Aération", "Ventilation"),
    "basin": ("Lavabo et robinetterie", "Basin and taps"),
    "shower_bath": ("Douche ou baignoire", "Shower or bath"),
    "wc": ("Cuvette et chasse d'eau", "Toilet and flush"),
}
FURNITURE = {
    "hob": ("Plaques de cuisson", "Hob"),
    "oven": ("Four", "Oven"),
    "microwave": ("Micro-ondes", "Microwave"),
    "fridge_freezer": ("Réfrigérateur et congélateur", "Fridge and freezer"),
    "plates_glasses": ("Vaisselle", "Plates, glasses and cutlery"),
    "pans_utensils": ("Ustensiles de cuisine", "Pans and utensils"),
    "dishwasher": ("Lave-vaisselle", "Dishwasher"),
    "bed_bedding": ("Lit et literie avec couette ou couverture", "Bed, mattress and duvet or blanket"),
    "curtains_shutters": ("Rideaux ou volets", "Curtains or shutters"),
    "desk": ("Bureau", "Desk"),
    "wardrobe": ("Armoire ou penderie", "Wardrobe"),
    "table_chairs": ("Table et sièges", "Table and chairs"),
    "sofa": ("Canapé", "Sofa"),
    "tv": ("Télévision", "TV"),
    "washing_machine": ("Lave-linge", "Washing machine"),
    "lights": ("Luminaires", "Lamps"),
    "storage_shelves": ("Étagères de rangement", "Storage shelves"),
    "cleaning_equipment": ("Matériel d'entretien", "Cleaning equipment"),
}
_WORDS = {**ROOMS, **PARTS, **FURNITURE}
_BASE = ("floor", "walls", "ceiling", "doors_windows", "electrics")
_MORE = {
    "entrance": ("front_door",),
    "living": ("heating",),
    "kitchen": ("sink_taps", "cupboards", "ventilation"),
    "bedroom": ("heating",),
    "bathroom": ("heating", "basin", "shower_bath", "ventilation"),
    "toilet": ("wc",),
}


def word(key: str) -> tuple[str, str]:
    """A room or a thing in French and in English; the parties' own words stay as typed."""
    base, _, index = key.partition(":")
    if base == "bedroom" and index.isdigit():
        return tuple(f"{name} {int(index) + 1}" for name in ROOMS["bedroom"])
    return _WORDS.get(key, (key, key))


def starting_items(home: Property) -> list[tuple[str, str]]:
    """(room, thing) pairs. Furniture follows what the landlord said about the home."""
    studio = home.bedrooms == 0
    count = max(home.bedrooms or 0, bedroom_count(home.room_details))
    bedrooms = [] if studio else ["bedroom"] if count == 1 else [f"bedroom:{i}" for i in range(count)]
    answers = home.walkthrough_answers or {}

    def there(item, space: str) -> bool:
        state = ((answers.get(space) or {}).get(item.key) or {}).get("state")
        # Unanswered: the furniture the law requires in a furnished home is expected there.
        return state != "absent" if state else bool(home.furnished and item.legal_key)

    pairs = []
    for room in ("entrance", "living", "kitchen", *bedrooms, "bathroom", "toilet"):
        space = room.partition(":")[0]
        pairs += [(room, part) for part in (*_BASE, *_MORE[space])]
        # What isn't in a room of its own on the walk-through goes in the main room.
        spaces = {"living": ("living", "home", *(["bedroom"] if studio else []))}.get(space, (space,))
        for item in CATALOGUE:
            if item.space not in spaces or item.key not in FURNITURE:
                continue
            answered_for = item.space if item.space != "bedroom" else room if ":" in room else "bedroom:0"
            if there(item, answered_for):
                pairs.append((room, item.key))
    return pairs
