"""
What each notification says, in French and English. The bell, the notifications
page and the email use the same words; the title is the email's subject.
"""

DEFAULT_LANGUAGE = "fr"
_SOMEONE = {"fr": "Quelqu'un", "en": "Someone"}  # the name may not be shown, or isn't known

_TEXTS = {
    "application_received": {
        "fr": ("Nouvelle candidature", "{name} a postulé pour « {home} ». Vous pouvez répondre dans Roomivo."),
        "en": ("New application", "{name} applied for “{home}”. You can answer in Roomivo."),
    },
    "application_reviewing": {
        "fr": ("Votre candidature est à l'étude", "Le propriétaire étudie votre candidature pour « {home} »."),
        "en": ("Your application is being reviewed", "The landlord is looking at your application for “{home}”."),
    },
    "application_approved": {
        "fr": ("Votre candidature est acceptée",
               "Bonne nouvelle ! Le propriétaire a accepté votre candidature pour « {home} »."),
        "en": ("Your application was accepted", "Good news! The landlord accepted your application for “{home}”."),
    },
    "application_rejected": {
        "fr": ("Votre candidature n'a pas été retenue",
               "Le propriétaire n'a pas retenu votre candidature pour « {home} »."),
        "en": ("Your application was not accepted", "The landlord did not accept your application for “{home}”."),
    },
    "application_withdrawn": {
        "fr": ("Candidature retirée", "Une personne a retiré sa candidature pour « {home} »."),
        "en": ("Application withdrawn", "Someone withdrew their application for “{home}”."),
    },
    "listing_closed": {
        "fr": ("Ce logement n'est plus disponible",
               "« {home} » n'est plus disponible. Votre candidature est donc close."),
        "en": ("This home is no longer available", "“{home}” is no longer available, so your application is closed."),
    },
    "question": {
        "fr": ("Nouvelle question sur votre annonce", "{name} a une question sur « {home} ». Vous pouvez répondre dans Roomivo."),
        "en": ("New question about your listing", "{name} has a question about “{home}”. You can answer in Roomivo."),
    },
    "message": {
        "fr": ("Nouveau message", "{name} vous a écrit au sujet de « {home} »."),
        "en": ("New message", "{name} wrote to you about “{home}”."),
    },
    "dispute_created": {
        "fr": ("Nouveau signalement", "{name} a signalé un problème : {subject}. Vous pouvez répondre dans Roomivo."),
        "en": ("New problem reported", "{name} reported a problem: {subject}. You can answer in Roomivo."),
    },
    "dispute_responded": {
        "fr": ("Réponse à votre signalement", "{name} a répondu à votre signalement : {subject}."),
        "en": ("Answer to the problem you reported", "{name} answered the problem you reported: {subject}."),
    },
    "lease_ready": {
        "fr": ("Votre bail est prêt à signer", "Un bail attend votre signature électronique. Relisez-le avant de signer."),
        "en": ("Your lease is ready to sign", "A lease is waiting for your electronic signature. Read it before you sign."),
    },
    "lease_corrected": {
        "fr": ("Votre bail a été modifié",
               "Le propriétaire a modifié le bail. Relisez-le : si vous l'aviez signé, il faut le signer à nouveau."),
        "en": ("Your lease was changed",
               "The landlord changed the lease. Read it again: if you had signed it, you need to sign it again."),
    },
    "lease_cancelled": {
        "fr": ("Le bail est annulé", "Le propriétaire a annulé le bail avant la signature. Votre candidature reste acceptée."),
        "en": ("The lease is cancelled",
               "The landlord cancelled the lease before it was signed. Your application is still accepted."),
    },
    "lease_signed": {
        "fr": ("Le bail est signé", "Les deux parties ont signé le bail. La preuve de signature est disponible."),
        "en": ("The lease is signed", "Both parties signed the lease. The proof of signature is available."),
    },
}

KINDS = frozenset(_TEXTS)


def text_of(kind: str, language: str, facts: dict) -> tuple[str, str]:
    """(title, message). `facts` are what people typed: filled in, never read as a template."""
    title, message = _TEXTS[kind][language]
    return title, message.format(**{**facts, "name": facts.get("name") or _SOMEONE[language]})


def language_of(user) -> str:
    chosen = (user.contact_preferences or {}).get("language")
    return chosen if chosen in ("fr", "en") else DEFAULT_LANGUAGE
