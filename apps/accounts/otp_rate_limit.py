"""Rate limits for OTP request and verification (cache-backed)."""

from django.conf import settings
from django.core.cache import cache


def _window_seconds() -> int:
    return int(getattr(settings, "OTP_RATE_LIMIT_WINDOW", 900))


def _request_limit() -> int:
    return int(getattr(settings, "OTP_REQUEST_RATE_LIMIT_ATTEMPTS", 8))


def _verify_limit() -> int:
    return int(getattr(settings, "OTP_VERIFY_RATE_LIMIT_ATTEMPTS", 15))


def _ip_key(prefix: str, request) -> str:
    ip = request.META.get("REMOTE_ADDR") or "unknown"
    return f"otp:{prefix}:ip:{ip}"


def _subject_key(prefix: str, subject: str) -> str:
    return f"otp:{prefix}:subject:{(subject or 'unknown').lower()}"


def is_otp_request_blocked(request, email: str) -> bool:
    limit = _request_limit()
    if cache.get(_ip_key("request", request), 0) >= limit:
        return True
    if cache.get(_subject_key("request", email), 0) >= limit:
        return True
    return False


def record_otp_request_attempt(request, email: str) -> None:
    window = _window_seconds()
    for key in (_ip_key("request", request), _subject_key("request", email)):
        cache.set(key, cache.get(key, 0) + 1, timeout=window)


def clear_otp_request_attempts(request, email: str) -> None:
    cache.delete(_ip_key("request", request))
    cache.delete(_subject_key("request", email))


def is_otp_verify_blocked(request, subject: str) -> bool:
    limit = _verify_limit()
    if cache.get(_ip_key("verify", request), 0) >= limit:
        return True
    if cache.get(_subject_key("verify", subject), 0) >= limit:
        return True
    return False


def record_otp_verify_failure(request, subject: str) -> None:
    window = _window_seconds()
    for key in (_ip_key("verify", request), _subject_key("verify", subject)):
        cache.set(key, cache.get(key, 0) + 1, timeout=window)