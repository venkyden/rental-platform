"""What each tenant document may prove, and why one is refused. Pure: no I/O.

The tenant picks a type, but the document decides. Only a paper that states an amount
counts as income: a school letter or a company registration proves a situation.
"""
import math
from typing import Optional

from fastapi import HTTPException

# What the reader may say a document really is.
DOCUMENT_KINDS = (
    "payslip", "employer_certificate", "employment_contract", "internship_agreement", "tax_notice",
    "enrolment_proof", "scholarship_notice", "pension_statement", "benefits_statement", "bank_statement",
    "bank_funds_certificate", "company_registration", "professional_card", "accounts",
    "guarantee_certificate", "bank_details", "identity_document", "other",
)

# The type picked on the screen -> the kinds that match it.
_INCOME_KINDS = {
    "payslip": {"payslip"},
    "employer_certificate": {"employer_certificate", "employment_contract"},
    "contract": {"employment_contract", "employer_certificate"},
    "internship_contract": {"internship_agreement", "employment_contract"},
    "tax_return": {"tax_notice"},
    "foreign_tax_return": {"tax_notice"},
    "scholarship": {"scholarship_notice"},
    "pension": {"pension_statement"},
    "benefits": {"benefits_statement"},
    "caf": {"benefits_statement"},
    "bank_statement": {"bank_statement"},
    "bank_funds_certificate": {"bank_funds_certificate", "bank_statement"},
    "accounting": {"accounts"},
}
_SITUATION_KINDS = {
    "student_id": {"enrolment_proof"},
    "kbis": {"company_registration"},
    "urssaf": {"company_registration"},
    "professional_card": {"professional_card"},
}
_GUARANTEES = {"visale_certificate", "garantme_certificate"}

_REFUSALS = {
    "unknown_type": ("Choisissez un type de document dans la liste.",
                     "Pick a document type from the list."),
    "guarantee": ("Un certificat de garantie s'ajoute à l'étape Garant.",
                  "A guarantee certificate goes in the Guarantor step."),
    "unavailable": ("La lecture des documents est indisponible pour le moment. Réessayez dans quelques minutes.",
                    "We can't read documents right now. Try again in a few minutes."),
    "unreadable": ("Nous n'avons pas pu lire ce document. Envoyez une copie nette et entière.",
                   "We couldn't read this document. Send a sharp copy of the whole page."),
    "wrong_document": ("Ce document ne correspond pas au type choisi.",
                       "This document doesn't match the type you picked."),
    "bank_details": ("N'envoyez pas de RIB : un propriétaire ne peut pas le demander avant la signature du bail.",
                     "Don't send bank details: a landlord can't ask for them before the lease is signed."),
    "name": ("Le nom sur le document ne correspond pas à celui de votre compte.",
             "The name on the document doesn't match your account name."),
    "expired_certificate": ("La date limite de ce certificat est dépassée. Demandez-en un nouveau.",
                            "This certificate's deadline has passed. Ask for a new one."),
    "not_income": ("Ce document n'indique pas de revenus. Envoyez une fiche de paie, un avis d'imposition ou un relevé de compte.",
                   "This document doesn't show income. Send a payslip, a tax return or a bank statement."),
    "no_amount": ("Ce document n'indique aucun montant.",
                  "This document doesn't show an amount."),
    "old_payslip": ("Cette fiche de paie date de plus de trois mois, ou son mois est illisible.",
                    "This payslip is more than three months old, or we couldn't read its month."),
    "employer": ("Le numéro SIRET de l'employeur est introuvable au registre national.",
                 "We couldn't find the employer's SIRET number in the national register."),
}


def refuse(code: str) -> HTTPException:
    """The screens translate `code`; `msg` is for anything that doesn't know it."""
    return HTTPException(status_code=422, detail={"code": code, "msg": " / ".join(_REFUSALS[code])})


def check_declared_type(document_type: str) -> None:
    if document_type in _GUARANTEES:
        raise refuse("guarantee")
    if document_type not in _INCOME_KINDS and document_type not in _SITUATION_KINDS:
        raise refuse("unknown_type")


def proves_income(document_type: str) -> bool:
    return document_type in _INCOME_KINDS


def situation_proved(document_type: str) -> Optional[str]:
    if document_type not in _SITUATION_KINDS:
        return None
    return "student" if document_type == "student_id" else "self_employed"


def kind_matches(document_type: str, kind: Optional[str]) -> bool:
    return kind in (_INCOME_KINDS.get(document_type) or _SITUATION_KINDS.get(document_type) or ())


def positive_amount(value) -> Optional[float]:
    try:
        amount = float(value)
    except (TypeError, ValueError):
        return None
    return amount if math.isfinite(amount) and amount > 0 else None
