"""Rules for education loan approval letters. Pure: no I/O.

An approval is a promise: lenders can still cancel it, and much of it pays tuition.
So it is never converted into months of rent.
"""
from datetime import date, timedelta
from typing import Literal, Optional

from dateutil.relativedelta import relativedelta

from app.services.guarantor_compliance import name_overlap

_DEFAULT_VALIDITY_MONTHS = 6  # what lenders usually grant when the letter doesn't say
_MAX_VALIDITY_MONTHS = 24     # longer than any course year: more likely a misread

Refusal = Literal["name", "date", "expired"]

REFUSAL_MESSAGES: dict[Refusal, str] = {
    "name": (
        "Le nom de l'emprunteur ne correspond pas à celui de votre compte. / "
        "The borrower's name doesn't match your account name."
    ),
    "date": (
        "La date de la lettre est illisible. Envoyez la page qui indique votre nom, le montant et la date. / "
        "We couldn't read the letter's date. Send the page showing your name, the amount and the date."
    ),
    "expired": (
        "Cet accord de prêt a expiré. Demandez une lettre à jour à votre banque. / "
        "This loan approval has expired. Ask your lender for an up-to-date letter."
    ),
}


def _date(value) -> Optional[date]:
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return None


def _months(value) -> Optional[int]:
    """Validity in months. Not printed: the usual six. Printed but unusable: None."""
    if value is None:
        return _DEFAULT_VALIDITY_MONTHS
    try:
        months = int(float(value))
    except (TypeError, ValueError, OverflowError):
        return None
    return months if 1 <= months <= _MAX_VALIDITY_MONTHS else None


def check_loan_letter(letter: dict, account_name: str, today: date) -> tuple[Optional[Refusal], Optional[date]]:
    """(reason for refusal, None), or (None, last day the approval is valid)."""
    if not name_overlap(letter.get("beneficiary_name"), account_name)[0]:
        return "name", None
    issued = _date(letter.get("issue_date"))
    # One day of slack: the letter may be issued in a time zone ahead of ours.
    if issued is None or issued > today + timedelta(days=1):
        return "date", None
    valid_until = _date(letter.get("expiry_date"))
    if valid_until is None:
        months = _months(letter.get("validity_months"))
        if months is None:
            return "date", None
        valid_until = issued + relativedelta(months=months)
    valid_until = min(valid_until, issued + relativedelta(months=_MAX_VALIDITY_MONTHS))
    return ("expired", None) if valid_until < today else (None, valid_until)
