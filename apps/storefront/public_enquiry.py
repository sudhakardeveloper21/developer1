"""Public landing-page enquiries → CRM leads."""

from __future__ import annotations

import json
import re

from django.core.cache import cache
from django.utils import timezone

from apps.core.models import ActivityEvent, ActivityLog, Lead, LeadStatus, Organization
from apps.crm.services import _public_id


def _client_ip(request) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def _rate_limit_key(ip: str) -> str:
    return f"lp-enquiry:{ip}"


def check_rate_limit(request, *, limit: int = 8, window_seconds: int = 3600) -> bool:
    """Return True if request is allowed."""
    ip = _client_ip(request)
    key = _rate_limit_key(ip)
    data = cache.get(key)
    if not data:
        cache.set(key, {"count": 1, "start": timezone.now().isoformat()}, window_seconds)
        return True
    if data.get("count", 0) >= limit:
        return False
    data["count"] = data.get("count", 0) + 1
    cache.set(key, data, window_seconds)
    return True


def default_organization() -> Organization | None:
    return Organization.objects.filter(status="active").order_by("created_at").first()


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def create_public_enquiry(
    *,
    name: str,
    email: str,
    phone: str = "",
    company: str = "",
    package_category: str,
    package_code: str,
    package_name: str,
    price_label: str,
    message: str = "",
) -> Lead:
    org = default_organization()
    if not org:
        raise ValueError("No active organization is configured for public enquiries.")

    name = (name or "").strip()
    email = (email or "").strip().lower()
    if len(name) < 2:
        raise ValueError("Please enter your name.")
    if not _EMAIL_RE.match(email):
        raise ValueError("Please enter a valid email address.")

    meta = {
        "package_category": package_category,
        "package_code": package_code,
        "package_name": package_name,
        "price_label": price_label,
        "message": (message or "").strip()[:2000],
        "channel": "lp_content_club",
    }
    lead = Lead.objects.create(
        public_id=_public_id("LED", f"lead-{org.id}"),
        organization=org,
        name=name,
        email=email,
        phone=(phone or "").strip()[:32],
        company=(company or "").strip()[:255],
        source="content_club_lp",
        status=LeadStatus.NEW,
        notes=json.dumps(meta, ensure_ascii=False),
        created_by=None,
    )
    ActivityLog.objects.create(
        organization=org,
        actor=None,
        event=ActivityEvent.LEAD_CREATED,
        message=lead.public_id,
        metadata=meta,
    )
    return lead