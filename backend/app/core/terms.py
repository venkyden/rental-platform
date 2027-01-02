"""The Terms of Use people accept.

Change TERMS_VERSION here and in frontend/lib/terms.ts when the text at /legal/terms
changes in substance: everyone is then asked again the next time they use the site.
"""

from app.core.timeutils import naive_utcnow

TERMS_VERSION = "2027-01"


def acceptance() -> dict:
    """What is kept: the version on screen, when, and that the person said they are 18 or over."""
    return {"version": TERMS_VERSION, "accepted_at": naive_utcnow().isoformat(timespec="seconds") + "Z", "adult": True}
