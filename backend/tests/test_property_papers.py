"""Whether a tax notice or a deed names the landlord and the home that is listed."""

import pytest

from app.services.property import PropertyData, property_verification_service

HOME = "12 rue des Essais  Nantes 44000 France"


@pytest.mark.parametrize("on_paper, account, address, expected", [
    ("SHARMA ANIL", "Anil Sharma", "12 RUE DES ESSAIS 44000 NANTES", (True, True)),
    ("M SHARMA ANIL OU MME SHARMA PRIYA", "Anil Sharma", "12 RUE DES ESSAIS 44000 NANTES", (True, True)),
    ("M. DUPRE HELENE", "Hélène Dupré", "12 BIS RUE DES ESSAIS 44000 NANTES", (True, True)),
    ("M SHARMA ANIL OU MME DUPRE PRIYA", "Anil Dupré", "12 RUE DES ESSAIS 44000 NANTES", (False, True)),
    ("SHARMA, ANIL", "Anil Sharma", "12 RUE DES ESSAIS 44000 NANTES", (True, True)),
    ("SHARMA ANIL, DUPRE PRIYA", "Priya Sharma", "12 RUE DES ESSAIS 44000 NANTES", (False, True)),
    ("SHARMA ANIL / DUPRE PRIYA", "Priya Sharma", "12 RUE DES ESSAIS 44000 NANTES", (False, True)),
    ("SHARMA ANIL KUMAR RAJ VIJAY", "Anil Sharma", "12 RUE DES ESSAIS 44000 NANTES", (True, True)),
    ("SHARMA PRIYA", "Anil Sharma", "12 RUE DES ESSAIS 44000 NANTES", (False, True)),
    ("SHARMA PRIYA", "Sharma", "12 RUE DES ESSAIS 44000 NANTES", (False, True)),
    ("SHARMA ANIL", "Anil Sharma", "14 RUE DES ESSAIS 44000 NANTES", (True, False)),
    ("SHARMA ANIL", "Anil Sharma", "12 RUE DES ESSAIS 44100 NANTES", (True, False)),
    ("SHARMA ANIL", "Anil Sharma", "3 BD DE LA MER 44500 LA BAULE", (True, False)),
])
def test_the_paper_names_the_landlord_and_the_home(on_paper, account, address, expected):
    paper = PropertyData(owner_name=on_paper, property_address=address, confidence_score=0.9)
    checks = property_verification_service._validate_property_data(paper, account, HOME)
    assert tuple(check["passed"] for check in checks[:2]) == expected
