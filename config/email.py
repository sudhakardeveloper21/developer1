"""Email configuration helpers (credentials from environment only)."""

from __future__ import annotations

import os
from typing import Any

from django.core.exceptions import ImproperlyConfigured

from config.env import env_bool, env_int

SMTP_BACKEND = "django.core.mail.backends.smtp.EmailBackend"


def smtp_backend_configured(backend: str) -> bool:
    return "smtp" in (backend or "").lower()


def build_email_settings() -> dict[str, Any]:
    """Build Django email-related settings from environment variables."""
    backend = os.environ.get("EMAIL_BACKEND", "").strip()
    host_user = os.environ.get("EMAIL_HOST_USER", "").strip()
    default_from = os.environ.get("DEFAULT_FROM_EMAIL", "").strip() or host_user

    return {
        "EMAIL_BACKEND": backend or SMTP_BACKEND,
        "EMAIL_HOST": os.environ.get("EMAIL_HOST", "smtp.gmail.com").strip(),
        "EMAIL_PORT": env_int("EMAIL_PORT", 587),
        "EMAIL_USE_TLS": env_bool("EMAIL_USE_TLS", True),
        "EMAIL_USE_SSL": env_bool("EMAIL_USE_SSL", False),
        "EMAIL_TIMEOUT": env_int("EMAIL_TIMEOUT", 30),
        "EMAIL_HOST_USER": host_user,
        "EMAIL_HOST_PASSWORD": os.environ.get("EMAIL_HOST_PASSWORD", ""),
        "DEFAULT_FROM_EMAIL": default_from,
        "EMAIL_SENDER_NAME": os.environ.get("EMAIL_SENDER_NAME", "Content Club").strip(),
    }


def validate_email_settings(settings_dict: dict[str, Any]) -> list[str]:
    """Return human-readable configuration errors (no secret values)."""
    errors: list[str] = []
    backend = settings_dict.get("EMAIL_BACKEND", "")

    if smtp_backend_configured(backend):
        if not settings_dict.get("EMAIL_HOST_USER"):
            errors.append("EMAIL_HOST_USER is required when using the SMTP email backend.")
        if not settings_dict.get("EMAIL_HOST_PASSWORD"):
            errors.append("EMAIL_HOST_PASSWORD is required when using the SMTP email backend.")
        if not settings_dict.get("DEFAULT_FROM_EMAIL"):
            errors.append(
                "DEFAULT_FROM_EMAIL (or EMAIL_HOST_USER) is required when using the SMTP email backend."
            )
        if settings_dict.get("EMAIL_USE_TLS") and settings_dict.get("EMAIL_USE_SSL"):
            errors.append("EMAIL_USE_TLS and EMAIL_USE_SSL cannot both be enabled.")
        port = int(settings_dict.get("EMAIL_PORT", 0))
        if settings_dict.get("EMAIL_USE_SSL") and port not in (465, 587):
            errors.append("EMAIL_USE_SSL is typically used with port 465 for Gmail.")

    return errors


def ensure_email_settings_valid(settings_dict: dict[str, Any]) -> None:
    errors = validate_email_settings(settings_dict)
    if errors:
        raise ImproperlyConfigured(" ".join(errors))