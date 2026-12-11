"""Centralized audit logging (no secrets in metadata)."""

from __future__ import annotations

from typing import Any

from apps.core.models import ActivityEvent, ActivityLog

_SENSITIVE_KEYS = frozenset({"password", "otp", "token", "secret", "credential", "session_key"})


def _sanitize_metadata(data: dict[str, Any] | None) -> dict:
    if not data:
        return {}
    out = {}
    for key, value in data.items():
        if any(s in key.lower() for s in _SENSITIVE_KEYS):
            continue
        if isinstance(value, str) and len(value) > 500:
            value = value[:500] + "…"
        out[key] = value
    return out


def audit_log(
    *,
    organization,
    actor,
    event: str,
    message: str = "",
    target_type: str = "",
    target_id: str = "",
    changes: dict | None = None,
) -> ActivityLog:
    meta = _sanitize_metadata(changes or {})
    if target_type:
        meta["target_type"] = target_type
    if target_id:
        meta["target_id"] = target_id
    return ActivityLog.objects.create(
        organization=organization,
        actor=actor,
        event=event,
        message=message[:255],
        metadata=meta,
    )