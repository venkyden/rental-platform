"""
A first draft of a listing's description, from what the landlord entered.

The text is public, so it never carries the street, the rent (which changes) or
how far things are. It states no quality the landlord didn't give: an answer from
the model that adds one, or a figure, is dropped for the plain sentences below.
"""

import asyncio
import logging
import re

from app.core.config import settings
from app.models.property_schemas import DescriptionGenerationRequest
from app.services.listing_privacy import names_only

logger = logging.getLogger(__name__)

_TYPES = {  # French noun and its ending in "meublé(e)"
    "apartment": ("Appartement", "", "apartment"), "house": ("Maison", "e", "house"),
    "studio": ("Studio", "", "studio"), "room": ("Chambre", "e", "room"),
}
_AMENITIES_FR = {  # as in property.amenity_labels (frontend/lib/i18n.ts)
    "elevator": "ascenseur", "balcony": "balcon", "parking": "parking", "garden": "jardin", "terrace": "terrasse",
    "cellar": "cave", "pool": "piscine", "gym": "salle de sport", "security": "sécurité",
}
# Praise and claims about who the home suits: allowed only in the landlord's own words.
_INVENTED = re.compile(
    r"magnifi\w*|superbe?\w*|splendid\w*|beautiful\w*|stunning|charm\w*|lumineu\w*|bright|sunny|ensoleill\w*|spaci\w*"
    r"|modern\w*|calme|quiet|peaceful|paisible|cosy|cozy|chaleureu\w*|c(?:œ|oe)ur|heart|id[ée]al\w*|parfait\w*|perfect\w*"
    r"|lux\w*|r[ée]nov\w*|confort\w*|comfort\w*|convenien\w*|privil[ée]gi\w*|prime|excellent\w*|exception\w*"
    r"|couples?|famil\w*|jeunes?|young", re.I)


def _places(items) -> list[str]:
    names = (re.sub(r"^\W+", "", n) for n in names_only(items) if not n.startswith("📋"))
    return [n for n in names if n]


def _count(number, one: str, many: str) -> str | None:
    return f"{number:g} {one if number == 1 else many}" if number else None


def plain_description(home: DescriptionGenerationRequest) -> str:
    fr = home.language == "fr"
    noun_fr, feminine, noun_en = _TYPES.get(home.property_type, ("Logement", "", "home"))
    size = f"{home.size_sqm:g} m²" if home.size_sqm else ""
    rooms = [r for r in (
        _count(home.bedrooms, *(("chambre", "chambres") if fr else ("bedroom", "bedrooms"))),
        _count(home.bathrooms, *(("salle de bain", "salles de bain") if fr else ("bathroom", "bathrooms"))),
    ) if r]
    if fr:
        state = "" if home.furnished is None else f" {'' if home.furnished else 'non '}meublé{feminine}"
        first = noun_fr + state + (f" de {size.replace('.', ',')}" if size else "") + (f" à {home.city}" if home.city else "")
        first += f", avec {' et '.join(rooms)}" if rooms else ""
        titles = ("Équipements : ", "Transports à proximité : ", "À proximité : ")
    else:
        state = "" if home.furnished is None else ("furnished " if home.furnished else "unfurnished ")
        first = ", ".join(p for p in ((state + noun_en).capitalize(), size, f"in {home.city}" if home.city else "",
                                      f"with {' and '.join(rooms)}" if rooms else "") if p)
        titles = ("Amenities: ", "Public transport nearby: ", "Nearby: ")
    amenities = [_AMENITIES_FR.get(a, a) if fr else a for a in home.amenities or []] + (home.custom_amenities or [])
    lists = (amenities, _places(home.public_transport), _places(home.nearby_landmarks))
    return "\n\n".join([first + "."] + [t + ", ".join(names) + "." for t, names in zip(titles, lists) if names])


def _adds_something(text: str, facts: str) -> bool:
    known = facts.casefold()
    figures = set(re.findall(r"\d+(?:[.,]\d+)?", text)) - set(re.findall(r"\d+(?:[.,]\d+)?", facts))
    return bool(figures) or any(word.casefold() not in known for word in _INVENTED.findall(text))


def _ask_model(facts: str, language: str) -> str:
    from google import genai

    client = genai.Client(api_key=settings.GEMINI_API_KEY)
    prompt = (
        f"Rewrite these facts about a home to let as two or three short, plain sentences in {language}.\n"
        "Use only these facts. Add no other figure, place, quality or opinion, and say nothing about who the home "
        "would suit. No title, no markdown, no comment: only the text.\n\n" + facts)
    for model in settings.GEMINI_MODEL_CANDIDATES:
        try:
            return (client.models.generate_content(model=model, contents=[prompt]).text or "").strip()  # type: ignore
        except Exception as error:
            if "404" not in str(error) and "NOT_FOUND" not in str(error):
                raise
            logger.warning("Model %s not found for the listing description, trying the next", model)
    return ""


async def suggest_description(home: DescriptionGenerationRequest) -> str:
    facts = plain_description(home)
    if not settings.GEMINI_API_KEY:
        return facts
    try:
        text = await asyncio.to_thread(_ask_model, facts, "French" if home.language == "fr" else "English")
    except Exception as error:
        logger.error("Listing description: the model failed, plain text used: %s", error)
        return facts
    return facts if not text or _adds_something(text, facts) else text
