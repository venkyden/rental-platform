"""Rules for a person who stands guarantor: which papers count, whose they are, what they earn."""
from datetime import date

import pytest

from app.services.guarantor_papers import (
    add_papers, clean_papers, income_covers, monthly_income, still_missing,
)

TODAY = date(2026, 6, 12)
STUDENT = "Arjun Rameshkumar Mehta"
VIKAS = ["Vikas MEHTA"]


def paper(kind, names=VIKAS, **facts):
    return {"kind": kind, "names": names, **facts}


ID = paper("passport", expires="2030-01-01")
ADDRESS = paper("utility_bill", issued="2026-05-02")
TAX = paper("tax_notice", year=2024)
PAYSLIPS = [paper("payslip", month=m, amount=a) for m, a in (("2026-03", 3000), ("2026-04", 3100), ("2026-05", 3200))]


def add(new, held=()):
    return add_papers(list(held), list(new), STUDENT, TODAY)


def test_one_file_with_every_paper_is_enough():
    held, refused = add([ID, ADDRESS, TAX, *PAYSLIPS])
    assert refused == []
    assert still_missing(held, TODAY) == []
    assert monthly_income(held) == 3100


def test_papers_can_come_one_by_one_and_in_any_order():
    held = []
    for p in [*PAYSLIPS, TAX, ADDRESS]:
        held, refused = add([p], held)
        assert refused == []
    assert still_missing(held, TODAY) == ["identity"]


@pytest.mark.parametrize("bad, code", [
    (paper("passport", expires="2026-06-11"), "expired_id"),
    (paper("passport"), "unreadable_date"),
    (paper("residence_permit", expires="2030-01-01"), "not_an_id"),
    (paper("utility_bill", issued="2026-02-01"), "old_address"),
    (paper("home_insurance"), "unreadable_date"),
    (paper("rent_receipt", issued="2026-01-31"), "old_address"),
    (paper("utility_bill", issued="2026-07-30"), "unreadable_date"),  # dated in the future: misread
    (paper("payslip", month="2026-01", amount=3000), "old_payslip"),
    (paper("payslip", month="soon", amount=3000), "unreadable_date"),
    (paper("payslip", month="2026-05"), "no_amount"),
    (paper("tax_notice", year=2023), "old_tax_notice"),
    (paper("bank_details"), "not_needed"),
    (paper("lease"), "not_needed"),
    (paper("bank_statement"), "not_needed"),
    (paper("other"), "unknown_paper"),
    (paper("passport", names=[], expires="2030-01-01"), "no_name"),
])
def test_a_paper_that_does_not_count_says_why(bad, code):
    held, refused = add([bad])
    assert held == []
    assert refused == [{"kind": bad["kind"], "code": code}]


def test_an_older_french_id_card_is_valid_five_years_longer():
    # Cards given to adults from 2004 to 2013 last 15 years, though they print 10.
    assert add([paper("french_id_card", expires="2023-05-01")])[1] == []
    assert add([paper("french_id_card", expires="2020-05-01")])[1][0]["code"] == "expired_id"
    assert add([paper("passport", expires="2023-05-01")])[1][0]["code"] == "expired_id"


def test_the_student_cannot_be_their_own_guarantor():
    held, refused = add([paper("passport", names=["Arjun MEHTA"], expires="2030-01-01")])
    assert held == [] and refused[0]["code"] == "own_paper"


@pytest.mark.parametrize("account", ["Arjun", "Mehta", "", None])
def test_an_account_without_a_full_name_cannot_hide_the_students_own_paper(account):
    own = paper("passport", names=["Arjun MEHTA"], expires="2030-01-01")
    held, refused = add_papers([], [own], account, TODAY)
    assert held == [] and refused[0]["code"] == "own_paper"


def test_all_papers_belong_to_one_person():
    held, _ = add([ID])
    held, refused = add([paper("tax_notice", names=["Priya SHARMA"], year=2024)], held)
    assert len(held) == 1 and refused[0]["code"] == "other_person"
    # A couple's paper names both: it counts for the one who is the guarantor.
    held, refused = add([paper("tax_notice", names=["Priya SHARMA", "MEHTA Vikas"], year=2024)], held)
    assert refused == []


def test_a_shared_paper_cannot_join_two_people():
    held, _ = add([paper("tax_notice", names=["Priya SHARMA", "Vikas MEHTA"], year=2024), ID])
    held, refused = add([paper("payslip", names=["Priya SHARMA"], month="2026-05", amount=9000)], held)
    assert refused[0]["code"] == "other_person" and monthly_income(held) is None


def test_the_same_payslip_sent_twice_counts_once():
    held, _ = add([PAYSLIPS[2], PAYSLIPS[2], PAYSLIPS[2]])
    assert "income" in still_missing(held, TODAY)


def test_a_part_month_is_left_out_of_the_average():
    first = paper("payslip", month="2026-03", amount=900, part_month=True)
    held, _ = add([first, *PAYSLIPS[1:]])
    assert "income" not in still_missing(held, TODAY)
    assert monthly_income(held) == 3150


def test_people_without_an_employer_can_finish():
    retired, _ = add([paper("pension_statement", issued="2026-05-31", amount=2000)])
    assert "income" not in still_missing(retired, TODAY)
    assert monthly_income(retired) == 2000
    one_year, _ = add([paper("accounts", year=2025, amount=36000)])
    assert "income" in still_missing(one_year, TODAY)
    both, _ = add([paper("accounts", year=2024, amount=24000)], one_year)
    assert "income" not in still_missing(both, TODAY)
    assert monthly_income(both) == 2500


def test_a_paper_that_went_stale_is_asked_for_again():
    held, _ = add([ID, ADDRESS, TAX, *PAYSLIPS])
    assert set(still_missing(held, date(2026, 12, 1))) == {"address", "income"}


@pytest.mark.parametrize("income, several, rent, answer", [
    (3000, False, 1000, "yes"),
    (2999, False, 1000, "no"),
    (2999, True, 1000, "unknown"),   # a second income we don't add up
    (3000, True, 1000, "yes"),
    (None, False, 1000, "unknown"),
    (3000, False, 0, None),
])
def test_three_times_the_rent(income, several, rent, answer):
    assert income_covers({"monthly_income": income, "several_incomes": several}, rent) == answer


def test_only_expected_facts_are_taken_from_the_reader():
    raw = {"papers": [
        {"kind": "payslip", "names": ["Vikas MEHTA", None, 7], "month": "2026-05", "amount": "3000", "iban": "x"},
        {"kind": "made_up", "names": "Vikas MEHTA", "amount": -4, "year": "2024", "expires": "never"},
        "nonsense",
    ]}
    assert clean_papers(raw) == [
        {"kind": "payslip", "names": ["Vikas MEHTA"], "month": "2026-05", "amount": 3000.0},
        {"kind": "other", "names": [], "year": 2024},
    ]
    assert clean_papers({"papers": None}) == [] and clean_papers([]) == []
