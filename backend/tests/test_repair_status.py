"""Backend tests for /api/repair-status public lookup endpoint."""
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # Fall back to frontend/.env file read
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
                break

ENDPOINT = f"{BASE_URL}/api/repair-status"
REF = "01F83E3C"
EMAIL = "delivered@resend.dev"


@pytest.fixture
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


class TestRepairStatus:
    def test_lookup_success(self, client):
        r = client.post(ENDPOINT, json={"reference": REF, "email": EMAIL})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["reference"] == REF
        assert "stage" in d
        assert "stage_history" in d
        assert "created_at" in d
        # must not leak private fields
        for forbidden in ("notes", "name", "phone", "quoted_price", "price"):
            assert forbidden not in d

    def test_lookup_case_insensitive_and_hash_prefix(self, client):
        r = client.post(ENDPOINT, json={"reference": f"#{REF.lower()}", "email": EMAIL.upper()})
        assert r.status_code == 200, r.text
        assert r.json()["reference"] == REF

    def test_lookup_wrong_email(self, client):
        r = client.post(ENDPOINT, json={"reference": REF, "email": "wrong@example.com"})
        assert r.status_code == 404
        assert r.json().get("detail") == "not_found"

    def test_lookup_short_reference_422(self, client):
        r = client.post(ENDPOINT, json={"reference": "abc", "email": EMAIL})
        assert r.status_code == 422

    def test_lookup_invalid_email_422(self, client):
        r = client.post(ENDPOINT, json={"reference": REF, "email": "notanemail"})
        assert r.status_code == 422

    def test_rate_limit_429(self, client):
        """Run last — locks IP for 60s."""
        last = None
        for _ in range(15):
            last = client.post(ENDPOINT, json={"reference": REF, "email": EMAIL})
        assert last.status_code == 429
        assert last.json().get("detail") == "too_many"
