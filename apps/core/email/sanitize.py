"""Sanitized logging helpers for email (never log secrets)."""

from __future__ import annotations

import re


def mask_email(address: str) -> str:
    address = (address or "").strip()
    if "@" not in address:
        return "***"
    local, domain = address.rsplit("@", 1)
    if len(local) <= 1:
        masked_local = "*"
    elif len(local) == 2:
        masked_local = local[0] + "*"
    else:
        masked_local = f"{local[0]}***{local[-1]}"
    return f"{masked_local}@{domain}"


def mask_recipients(addresses: list[str]) -> str:
    return ", ".join(mask_email(a) for a in addresses)


_SECRET_PATTERNS = (
    re.compile(r"(password|passwd|pwd|secret|token|api[_-]?key)\s*[=:]\s*\S+", re.I),
)


def sanitize_error_message(message: str, max_length: int = 500) -> str:
    text = (message or "").strip()
    for pattern in _SECRET_PATTERNS:
        text = pattern.sub("[redacted]", text)
    if len(text) > max_length:
        return text[: max_length - 3] + "..."
    return text