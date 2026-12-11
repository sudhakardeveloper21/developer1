"""Login rate limiting by client IP and email (cache-backed)."""

from django.conf import settings
from django.core.cache import cache


def _max_attempts() -> int:
    return int(getattr(settings, "LOGIN_RATE_LIMIT_ATTEMPTS", 10))


def _window_seconds() -> int:
    return int(getattr(settings, "LOGIN_RATE_LIMIT_WINDOW", 900))


def _ip_key(request) -> str:
    ip = request.META.get("REMOTE_ADDR") or "unknown"
    return f"login:ip:{ip}"


def _email_key(email: str) -> str:
    return f"login:email:{email.lower()}"


def is_login_blocked(request, email: str) -> bool:
    limit = _max_attempts()
    if cache.get(_ip_key(request), 0) >= limit:
        return True
    if cache.get(_email_key(email), 0) >= limit:
        return True
    return False


def record_failed_login(request, email: str) -> None:
    window = _window_seconds()
    for key in (_ip_key(request), _email_key(email)):
        cache.set(key, cache.get(key, 0) + 1, timeout=window)


def clear_login_attempts(request, email: str) -> None:
    cache.delete(_ip_key(request))
    cache.delete(_email_key(email))