"""Read-only export of the Django PostgreSQL database.

This script never writes to PostgreSQL and never prints passwords or hashes.
Output is written outside the repository.
"""

from __future__ import annotations

import json
import os
import sys
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from uuid import UUID

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django

django.setup()

from django.apps import apps


def serialize(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, bytes):
        return None
    if hasattr(value, "name") and hasattr(value, "storage"):
        return value.name or ""
    return value


def main() -> None:
    backup_dir = Path.home() / "ContentClubBackup" / "mysql-migration"
    backup_dir.mkdir(parents=True, exist_ok=True)
    payload = {}
    for model in apps.get_models():
        label = model._meta.label
        rows = []
        for obj in model.objects.all().iterator():
            row = {}
            for field in model._meta.fields:
                value = getattr(obj, field.attname)
                if field.name in {"password", "token", "otp_digest"}:
                    row[field.attname] = value
                    continue
                row[field.attname] = serialize(value)
            rows.append(row)
        payload[label] = rows
        print(f"{label}: {len(rows)}")
    target = backup_dir / "django-export.json"
    target.write_text(json.dumps(payload), encoding="utf-8")
    print(f"Wrote {target}")


if __name__ == "__main__":
    main()
