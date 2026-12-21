"""Privacy Website Checker API, worldwide.

POST /api/scan {url, framework}  fetch safely, run the checks for the
                                  chosen framework, store and return the report
GET  /api/frameworks              the frameworks a report can be judged against
GET  /api/reports      recent stored reports (summary rows)
GET  /api/reports/{id} one full stored report
GET  /api/health       liveness, used by the frontend status line
"""

from __future__ import annotations

from urllib.parse import urljoin, urlparse

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import Literal

from pydantic import BaseModel, Field

from . import db
from .checks import PageEvidence, analyse_page, find_privacy_link, strip_tags
from .fetcher import FetchError, fetch_html
from .frameworks import FRAMEWORKS

app = FastAPI(
    title="Privacy Website Checker API",
    description="Educational privacy first check for business websites worldwide, judged against a chosen framework. Not legal advice.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


FrameworkId = Literal[
    "global", "gdpr", "ccpa", "ndpa", "lgpd", "pipeda", "popia", "dpdp"
]


class ScanRequest(BaseModel):
    url: str = Field(min_length=4, max_length=2048)
    framework: FrameworkId = "global"


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "privacy-website-checker"}


@app.get("/api/frameworks")
def frameworks() -> list[dict]:
    return [
        {
            "id": f["id"],
            "label": f["label"],
            "region": f["region"],
            "summary": f["summary"],
        }
        for f in FRAMEWORKS
    ]


@app.post("/api/scan")
def scan(request: ScanRequest) -> dict:
    try:
        final_url, html = fetch_html(request.url)
    except FetchError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None

    notes: list[str] = []
    extra_text = ""
    privacy_href = find_privacy_link(html)
    if privacy_href:
        privacy_url = urljoin(final_url, privacy_href)
        # Only follow the privacy page on the same host, through the same
        # SSRF-safe fetcher. Rights and retention wording usually lives there.
        if urlparse(privacy_url).hostname == urlparse(final_url).hostname:
            try:
                _, privacy_html = fetch_html(privacy_url)
                extra_text = strip_tags(privacy_html)
                notes.append(
                    "The linked privacy policy page was also read, so rights, retention "
                    "and lawful basis checks use both pages."
                )
            except FetchError:
                notes.append(
                    "A privacy policy is linked, but that page could not be fetched, "
                    "so some checks rest on the homepage alone."
                )
    else:
        notes.append("No privacy policy link was found, so checks rest on this page alone.")

    report = analyse_page(
        PageEvidence(html=html, url=final_url, extra_text=extra_text, notes=notes),
        source="api",
        framework=request.framework,
    )
    db.save_report(report)
    return report


@app.get("/api/reports")
def reports() -> list[dict]:
    return db.list_reports()


@app.get("/api/reports/{report_id}")
def report_by_id(report_id: str) -> dict:
    report = db.get_report(report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="No stored report with that id.")
    return report
