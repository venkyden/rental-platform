"""
What each notification says, in French and English. The bell, the notifications
page and the email use the same words; the title is the email's subject.
"""

from datetime import datetime
from zoneinfo import ZoneInfo

DEFAULT_LANGUAGE = "fr"
_DAYS = {
    "fr": ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"),
    "en": ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"),
}
_MONTHS = {
    "fr": ("janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre",
           "novembre", "décembre"),
    "en": ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
           "November", "December"),
}
_SOMEONE = {"fr": "Quelqu'un", "en": "Someone"}  # the name may not be shown, or isn't known

_TEXTS = {
    "application_received": {
        "fr": ("Nouvelle candidature", "{name} a postulé pour « {home} ». Vous pouvez répondre dans Roomivo."),
        "en": ("New application", "{name} applied for “{home}”. You can answer in Roomivo."),
    },
    "application_with_visit": {
        "fr": ("Nouvelle candidature, avec une demande de visite",
               "{name} a postulé pour « {home} » et souhaite visiter le {when}. Confirmez la visite dans Roomivo."),
        "en": ("New application, with a visit request",
               "{name} applied for “{home}” and would like to visit on {when}. Confirm the visit in Roomivo."),
    },
    "application_reviewing": {
        "fr": ("Votre candidature est à l'étude", "Le propriétaire étudie votre candidature pour « {home} »."),
        "en": ("Your application is being reviewed", "The landlord is looking at your application for “{home}”."),
    },
    "application_approved": {
        "fr": ("Votre candidature est acceptée",
               "Bonne nouvelle ! Le propriétaire a accepté votre candidature pour « {home} ». "
               "Ne payez rien avant d'avoir signé le bail."),
        "en": ("Your application was accepted",
               "Good news! The landlord accepted your application for “{home}”. "
               "Pay nothing before you have signed the lease."),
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
    "visit_asked": {
        "fr": ("Nouvelle demande de visite",
               "{name} souhaite visiter « {home} » le {when}. Confirmez ou refusez dans Roomivo."),
        "en": ("New visit request",
               "{name} would like to visit “{home}” on {when}. Confirm or decline in Roomivo."),
    },
    "visit_confirmed": {
        "fr": ("Votre visite est confirmée",
               "Le propriétaire vous attend pour « {home} » le {when}. L'adresse ou le lien vidéo est dans Roomivo. "
               "Ne payez rien avant d'avoir signé le bail."),
        "en": ("Your visit is confirmed",
               "The landlord expects you for “{home}” on {when}. The address or the video link is in Roomivo. "
               "Pay nothing before you have signed the lease."),
    },
    "visit_cancelled": {
        "fr": ("Visite annulée", "La visite de « {home} » prévue le {when} n'aura pas lieu."),
        "en": ("Visit cancelled", "The visit to “{home}” on {when} will not take place."),
    },
    "lease_ready": {
        "fr": ("Votre bail est prêt à signer", "Un bail attend votre signature électronique. Relisez-le avant de signer."),
        "en": ("Your lease is ready to sign", "A lease is waiting for your electronic signature. Read it before you sign."),
    },
    "lease_your_turn": {
        "fr": ("À vous de signer le bail", "L'autre partie a signé le bail. Relisez-le, puis signez-le à votre tour."),
        "en": ("Your turn to sign the lease", "The other party has signed the lease. Read it, then sign it too."),
    },
    "lease_corrected": {
        "fr": ("Votre bail a été modifié",
               "Le propriétaire a modifié le bail. Relisez-le : si vous l'aviez signé, il faut le signer à nouveau."),
        "en": ("Your lease was changed",
               "The landlord changed the lease. Read it again: if you had signed it, you need to sign it again."),
    },
    "lease_report_added": {
        "fr": ("Un document a été ajouté à votre bail",
               "Le propriétaire a joint un diagnostic au bail. Vous pouvez l'ouvrir depuis la page du bail."),
        "en": ("A document was added to your lease",
               "The landlord added a report to the lease. You can open it from the lease page."),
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
    "bank_ready": {
        "fr": ("Les coordonnées bancaires sont prêtes",
               "Le propriétaire a indiqué le compte pour le premier versement. Consultez-le uniquement dans Roomivo."),
        "en": ("The bank details are ready",
               "The landlord gave the account for the first payment. Only rely on the one shown in Roomivo."),
    },
    "bank_changed": {
        "fr": ("Les coordonnées bancaires ont changé",
               "Le propriétaire a modifié le compte pour le premier versement. Vérifiez-le dans Roomivo avant de payer."),
        "en": ("The bank details have changed",
               "The landlord changed the account for the first payment. Check it in Roomivo before you pay."),
    },
    "payment_sent": {
        "fr": ("Votre locataire indique avoir payé",
               "Vérifiez votre compte bancaire, puis confirmez la réception dans Roomivo."),
        "en": ("Your tenant says the payment was made", "Check your bank account, then confirm in Roomivo that it arrived."),
    },
    "payment_received": {
        "fr": ("Votre paiement est bien arrivé", "Le propriétaire confirme avoir reçu votre virement."),
        "en": ("Your payment has arrived", "The landlord confirms that your transfer arrived."),
    },
    "inventory_ready": {
        "fr": ("Un état des lieux à signer",
               "L'état des lieux est rempli et attend votre signature. Relisez-le bien : vous pouvez encore le corriger."),
        "en": ("A home inventory to sign",
               "The inventory is filled in and waits for your signature. Read it carefully: you can still correct it."),
    },
    "inventory_reopened": {
        "fr": ("L'état des lieux est à revoir",
               "L'autre personne veut le corriger. Les signatures sont annulées : il faudra le relire et le signer à nouveau."),
        "en": ("The home inventory is being corrected",
               "The other person wants to correct it. Signatures are cancelled: read it and sign it again."),
    },
    "inventory_signed": {
        "fr": ("L'état des lieux est signé", "Vous l'avez signé tous les deux. Téléchargez votre exemplaire et gardez-le."),
        "en": ("The home inventory is signed", "You have both signed it. Download your copy and keep it."),
    },
    "inventory_addition": {
        "fr": ("Un ajout demandé à l'état des lieux",
               "Votre locataire demande de compléter l'état des lieux. Acceptez ou refusez dans Roomivo."),
        "en": ("An addition to the home inventory",
               "Your tenant asks to complete the inventory. Accept or refuse in Roomivo."),
    },
    "inventory_answer": {
        "fr": ("Réponse à votre demande d'ajout", "Le propriétaire a répondu à votre demande sur l'état des lieux."),
        "en": ("Answer to your addition request", "The landlord answered your request about the inventory."),
    },
}

KINDS = frozenset(_TEXTS)


def _when(start: str, language: str) -> str:
    """"mardi 5 janvier à 10:00 (heure de Paris)": students book from other time zones."""
    at = datetime.fromisoformat(start).astimezone(ZoneInfo("Europe/Paris"))
    day = f"{_DAYS[language][at.weekday()]} {at.day} {_MONTHS[language][at.month - 1]}"
    return f"{day} à {at:%H:%M} (heure de Paris)" if language == "fr" else f"{day} at {at:%H:%M} (Paris time)"


def text_of(kind: str, language: str, facts: dict) -> tuple[str, str]:
    """(title, message). `facts` are what people typed: filled in, never read as a template."""
    title, message = _TEXTS[kind][language]
    if "start" in facts:
        facts = {**facts, "when": _when(facts["start"], language)}
    return title, message.format(**{**facts, "name": facts.get("name") or _SOMEONE[language]})


def language_of(user) -> str:
    chosen = (user.contact_preferences or {}).get("language")
    return chosen if chosen in ("fr", "en") else DEFAULT_LANGUAGE
