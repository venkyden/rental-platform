"""Rules for education loan approval letters. Pure: no I/O.

An approval is a promise: lenders can still cancel it, and much of it pays tuition.
So it is never converted into months of rent.
"""
from datetime import date
from typing import Literal, Optional

from dateutil.relativedelta import relativedelta

from app.services.guarantor_compliance import name_overlap

_DEFAULT_VALIDITY_MONTHS = 6  # what lenders usually grant when the letter doesn't say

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


def check_loan_letter(letter: dict, account_name: str, today: date) -> Optional[Refusal]:
    """Why the letter is refused, or None when it is the student's own and still valid."""
    if not name_overlap(letter.get("beneficiary_name"), account_name)[0]:
        return "name"
    expiry = _date(letter.get("expiry_date"))
    if expiry is None:
        issued = _date(letter.get("issue_date"))
        if issued is None:
            return "date"
        months = letter.get("validity_months")
        valid_for = months if isinstance(months, int) and months > 0 else _DEFAULT_VALIDITY_MONTHS
        expiry = issued + relativedelta(months=valid_for)
    return "expired" if expiry < today else None
