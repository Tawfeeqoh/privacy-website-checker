import pytest
from fastapi.testclient import TestClient

from app import main

HOMEPAGE = """<html><head><title>Shop</title>
<script src="https://www.googletagmanager.com/gtag/js?id=G-1"></script></head>
<body><h1>Shop</h1>
<form><label>Email address <input type="email" name="email"></label></form>
<footer><a href="/privacy">Privacy policy</a>
<a href="mailto:hello@shop.example">hello@shop.example</a></footer>
</body></html>"""

PRIVACY_PAGE = """<html><body><h1>Privacy policy</h1>
<p>Your rights: right to access, rectification, erasure. Lawful basis: consent.
The purpose of collection is to fulfil orders. Retention: deleted after 12 months.
Not directed at children.</p></body></html>"""


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("PRIVACY_DB_PATH", str(tmp_path / "reports.db"))
    return TestClient(main.app)


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_scan_stores_and_returns_report(client, monkeypatch):
    def fake_fetch(url):
        if url.endswith("/privacy"):
            return url, PRIVACY_PAGE
        return "https://shop.example/", HOMEPAGE

    monkeypatch.setattr(main, "fetch_html", fake_fetch)
    response = client.post("/api/scan", json={"url": "https://shop.example/"})
    assert response.status_code == 200
    report = response.json()
    assert report["source"] == "api"
    assert 0 <= report["score"] <= 100
    assert len(report["checks"]) == 12
    assert report["framework"] == "global"
    assert [t["name"] for t in report["trackers"]] == ["Google Tag Manager"]
    rights = next(c for c in report["checks"] if c["id"] == "data-rights")
    assert rights["status"] == "pass"  # wording came from the privacy page

    listing = client.get("/api/reports")
    assert listing.status_code == 200
    assert listing.json()[0]["id"] == report["id"]

    stored = client.get(f"/api/reports/{report['id']}")
    assert stored.status_code == 200
    assert stored.json()["score"] == report["score"]


def test_scan_refusal_is_a_plain_422(client, monkeypatch):
    def refuse(url):
        raise main.FetchError("That address points to a private or local network.")

    monkeypatch.setattr(main, "fetch_html", refuse)
    response = client.post("/api/scan", json={"url": "http://127.0.0.1/"})
    assert response.status_code == 422
    assert "private" in response.json()["detail"]


def test_missing_report_is_404(client):
    assert client.get("/api/reports/nope").status_code == 404


def test_scan_requires_a_url(client):
    assert client.post("/api/scan", json={}).status_code == 422


def test_frameworks_endpoint_lists_eight(client):
    response = client.get("/api/frameworks")
    assert response.status_code == 200
    ids = [f["id"] for f in response.json()]
    assert ids == ["global", "gdpr", "ccpa", "ndpa", "lgpd", "pipeda", "popia", "dpdp"]


def test_scan_accepts_framework_and_stores_it(client, monkeypatch):
    def fake_fetch(url):
        if url.endswith("/privacy"):
            return url, PRIVACY_PAGE
        return "https://shop.example/", HOMEPAGE

    monkeypatch.setattr(main, "fetch_html", fake_fetch)
    response = client.post(
        "/api/scan", json={"url": "https://shop.example/", "framework": "ccpa"}
    )
    assert response.status_code == 200
    report = response.json()
    assert report["framework"] == "ccpa"
    assert report["frameworkLabel"] == "California CCPA/CPRA"
    do_not_sell = next(c for c in report["checks"] if c["id"] == "do-not-sell")
    assert do_not_sell["status"] in {"fail", "warning"}
    listing = client.get("/api/reports").json()
    assert listing[0]["framework"] == "ccpa"


def test_scan_rejects_unknown_framework(client):
    response = client.post(
        "/api/scan", json={"url": "https://shop.example/", "framework": "mars"}
    )
    assert response.status_code == 422
