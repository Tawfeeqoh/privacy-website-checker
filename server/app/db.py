"""SQLite report storage. One table, plain SQL, no ORM fog."""

from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path

DEFAULT_DB = Path(__file__).resolve().parent.parent / "reports.db"


def db_path() -> str:
    return os.environ.get("PRIVACY_DB_PATH") or os.environ.get(
        "NDPA_DB_PATH", str(DEFAULT_DB)
    )


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(db_path())
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS reports (
            id TEXT PRIMARY KEY,
            url TEXT NOT NULL,
            score INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            framework TEXT NOT NULL DEFAULT 'global',
            report_json TEXT NOT NULL
        )
        """
    )
    # Migrate databases created before worldwide frameworks existed.
    columns = {row[1] for row in conn.execute("PRAGMA table_info(reports)")}
    if "framework" not in columns:
        conn.execute(
            "ALTER TABLE reports ADD COLUMN framework TEXT NOT NULL DEFAULT 'global'"
        )
    return conn


def save_report(report: dict) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO reports"
            " (id, url, score, created_at, framework, report_json)"
            " VALUES (?, ?, ?, ?, ?, ?)",
            (
                report["id"],
                report["url"],
                report["score"],
                report["createdAt"],
                report.get("framework", "global"),
                json.dumps(report),
            ),
        )


def list_reports(limit: int = 50) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT id, url, score, created_at, framework FROM reports"
            " ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [
        {
            "id": r["id"],
            "url": r["url"],
            "score": r["score"],
            "createdAt": r["created_at"],
            "framework": r["framework"],
        }
        for r in rows
    ]


def get_report(report_id: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT report_json FROM reports WHERE id = ?", (report_id,)
        ).fetchone()
    return json.loads(row["report_json"]) if row else None
