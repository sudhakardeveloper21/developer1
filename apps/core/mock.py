"""Load interconnected mock JSON for V1 UI demonstrations."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from django.conf import settings

MOCK_DIR = Path(settings.BASE_DIR) / "mock_data"


@lru_cache(maxsize=32)
def load_json(name: str):
    path = MOCK_DIR / name
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


def mock_bundle():
    """Return all primary datasets as a dict."""
    return {
        "users": load_json("users.json"),
        "clients": load_json("clients.json"),
        "employees": load_json("employees.json"),
        "services": load_json("services.json"),
        "packages": load_json("packages.json"),
        "orders": load_json("orders.json"),
        "tasks": load_json("tasks.json"),
        "notifications": load_json("notifications.json"),
        "contracts": load_json("contracts.json"),
        "payments": load_json("payments.json"),
        "leads": load_json("leads.json"),
        "activity_logs": load_json("activity_logs.json"),
    }


def find_by_id(collection: list, record_id: str, key: str = "id"):
    for item in collection:
        if str(item.get(key)) == str(record_id):
            return item
    return None


def dashboard_kpis():
    data = mock_bundle()
    clients = data["clients"]
    employees = data["employees"]
    orders = data["orders"]
    tasks = data["tasks"]
    payments = data["payments"]

    active_tasks = [t for t in tasks if t["status"] not in ("completed", "cancelled")]
    pending_approvals = [t for t in tasks if t["status"] == "client_review"]
    overdue_tasks = [t for t in tasks if t.get("is_overdue")]
    completed_projects = [o for o in orders if o["status"] == "completed"]
    revenue = sum(p["amount"] for p in payments if p["status"] == "paid")

    return {
        "total_clients": len(clients),
        "active_employees": len([e for e in employees if e["status"] == "active"]),
        "total_orders": len(orders),
        "active_tasks": len(active_tasks),
        "pending_approvals": len(pending_approvals),
        "completed_projects": len(completed_projects),
        "demo_revenue": revenue,
        "overdue_tasks": len(overdue_tasks),
    }