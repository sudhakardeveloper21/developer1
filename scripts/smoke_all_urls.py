"""Render-smoke all named Django routes with placeholder URL kwargs where needed."""
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django

django.setup()

from django.test import Client
from django.urls import URLPattern, URLResolver, get_resolver

PLACEHOLDER = {
    "lead_id": "LED-001",
    "client_id": "CLT-001",
    "employee_id": "EMP-001",
    "admin_id": "ADM-001",
    "order_id": "ORD-20260001",
    "task_id": "TSK-20260001",
    "service_id": "SRV-001",
    "package_id": "PKG-001",
    "payment_id": "PAY-001",
    "contract_id": "CTR-001",
    "log_id": "LOG-001",
    "notification_id": "NTF-001",
    "slug": "video-production",
    "workspace": "admin",
}


def iter_patterns(patterns, prefixes=None):
    prefixes = prefixes or []
    for pattern in patterns:
        if isinstance(pattern, URLResolver):
            prefix = prefixes + [str(pattern.pattern)]
            yield from iter_patterns(pattern.url_patterns, prefix)
        elif isinstance(pattern, URLPattern):
            yield "/".join(prefixes + [str(pattern.pattern)]), pattern


client = Client()
resolver = get_resolver()
errors = []
checked = 0

for prefix, pattern in iter_patterns(resolver.url_patterns):
    if not pattern.name:
        continue
    route = "/" + prefix.replace("//", "/")
    route = re.sub(r"<[^>]+>", lambda m: PLACEHOLDER.get(m.group(0).strip("<>:intstr"), "demo"), route)
    route = route.replace("^", "").replace("$", "")
    if "admin/" in route and route.startswith("admin/"):
        continue
    checked += 1
    response = client.get(route)
    if response.status_code >= 500:
        errors.append((route, response.status_code))

print(f"Checked {checked} named routes")
if errors:
    for route, code in errors:
        print("FAIL", code, route)
    sys.exit(1)
print("All routes returned <500")