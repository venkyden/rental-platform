"""In production nobody can browse the list of every API route."""

import os
import subprocess
import sys
from pathlib import Path

import pytest
from cryptography.fernet import Fernet

CODE = "from app.main import fastapi_app as a; print(a.docs_url, a.redoc_url, a.openapi_url)"


@pytest.mark.parametrize("environment, pages", [("production", "None None None"), ("test", "/docs /redoc /openapi.json")])
def test_api_pages(environment, pages):
    env = {**os.environ, "ENVIRONMENT": environment, "FRONTEND_URL": "https://roomivo.eu",
           **{key: os.urandom(32).hex() for key in ("SECRET_KEY", "CREDENTIAL_SIGNING_KEY")},
           "MASTER_ENCRYPTION_KEY": Fernet.generate_key().decode()}
    out = subprocess.run([sys.executable, "-c", CODE], cwd=Path(__file__).resolve().parents[1], env=env,
                         capture_output=True, text=True, timeout=60)
    assert out.returncode == 0, out.stderr[-1500:]
    assert out.stdout.strip().splitlines()[-1] == pages
