"""Email OTP generation, delivery, and verification (login purpose)."""

from __future__ import annotations

import logging
import secrets
from dataclasses import dataclass
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import AccountStatus, OTPChallenge, OTPPurpose, User
from apps.accounts.otp_rate_limit import (
    is_otp_request_blocked,
    is_otp_verify_blocked,
    record_otp_request_attempt,
    record_otp_verify_failure,
)
from apps.core.email import EmailService

logger = logging.getLogger("apps.accounts.otp")


class OTPErrorCode:
    INVALID = "invalid"
    EXPIRED = "expired"
    CONSUMED = "consumed"
    INVALIDATED = "invalidated"
    MAX_ATTEMPTS = "max_attempts"
    SESSION_MISMATCH = "session_mismatch"
    PURPOSE_MISMATCH = "purpose_mismatch"
    USER_INACTIVE = "user_inactive"
    RATE_LIMITED = "rate_limited"
    NOT_FOUND = "not_found"


@dataclass(frozen=True, slots=True)
class OTPRequestResult:
    """Never includes the plain OTP."""

    challenge_id: str | None
    email_sent: bool
    eligible_user: bool
    generic_message: str


@dataclass(frozen=True, slots=True)
class OTPVerifyResult:
    user: User | None
    success: bool
    error_code: str | None = None


def _otp_expiry_seconds() -> int:
    return int(getattr(settings, "OTP_EXPIRY_SECONDS", 300))


def _otp_resend_seconds() -> int:
    return int(getattr(settings, "OTP_RESEND_SECONDS", 60))


def _otp_max_attempts() -> int:
    return int(getattr(settings, "OTP_MAX_ATTEMPTS", 5))


def generate_otp_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp_code(code: str) -> str:
    return make_password(code)


def verify_otp_code(code: str, otp_digest: str) -> bool:
    return check_password(code, otp_digest)


def get_login_eligible_user(email: str) -> User | None:
    normalized = User.objects.normalize_email(email).strip().lower()
    try:
        user = User.objects.get(email__iexact=normalized)
    except User.DoesNotExist:
        return None
    if not user.is_active or user.account_status != AccountStatus.ACTIVE:
        return None
    return user


def _invalidate_login_challenges(*, email: str, exclude_id=None) -> None:
    qs = OTPChallenge.objects.filter(
        email__iexact=email,
        purpose=OTPPurpose.LOGIN,
        consumed_at__isnull=True,
        invalidated_at__isnull=True,
    )
    if exclude_id:
        qs = qs.exclude(pk=exclude_id)
    qs.update(invalidated_at=timezone.now())


@transaction.atomic
def issue_login_otp(*, request, email: str) -> OTPRequestResult:
    generic = (
        "If your account is eligible, a verification code has been sent to your email address."
    )
    normalized = User.objects.normalize_email(email).strip().lower()

    if is_otp_request_blocked(request, normalized):
        record_otp_request_attempt(request, normalized)
        return OTPRequestResult(None, False, False, generic)

    record_otp_request_attempt(request, normalized)

    user = get_login_eligible_user(normalized)
    if user is None:
        return OTPRequestResult(None, False, False, generic)

    if not request.session.session_key:
        request.session.create()

    session_key = request.session.session_key or ""
    _invalidate_login_challenges(email=normalized)

    plain_code = generate_otp_code()
    expires_at = timezone.now() + timedelta(seconds=_otp_expiry_seconds())
    challenge = OTPChallenge.objects.create(
        email=normalized,
        user=user,
        purpose=OTPPurpose.LOGIN,
        otp_digest=hash_otp_code(plain_code),
        expires_at=expires_at,
        session_key=session_key,
        last_sent_at=timezone.now(),
    )

    email_result = EmailService().send_template_email(
        template_base="login_otp",
        subject="Content Club — Your Login Verification Code",
        to=normalized,
        context={
            "otp_code": plain_code,
            "valid_minutes": max(1, _otp_expiry_seconds() // 60),
            "first_name": user.first_name or user.display_name,
        },
        raise_on_failure=False,
    )

    if not email_result.success:
        logger.warning(
            "Login OTP email failed for masked recipient backend=%s error=%s",
            email_result.backend,
            email_result.error_message,
        )
        transaction.set_rollback(True)
        return OTPRequestResult(None, False, True, generic)

    return OTPRequestResult(str(challenge.id), True, True, generic)


@transaction.atomic
def resend_login_otp(*, request, challenge_id: str) -> OTPRequestResult:
    generic = (
        "If your account is eligible, a verification code has been sent to your email address."
    )
    if not challenge_id:
        return OTPRequestResult(None, False, False, generic)

    try:
        challenge = OTPChallenge.objects.select_for_update().get(pk=challenge_id)
    except OTPChallenge.DoesNotExist:
        return OTPRequestResult(None, False, False, generic)

    normalized = challenge.email
    if is_otp_request_blocked(request, normalized):
        record_otp_request_attempt(request, normalized)
        return OTPRequestResult(None, False, False, generic)

    record_otp_request_attempt(request, normalized)

    if challenge.purpose != OTPPurpose.LOGIN:
        return OTPRequestResult(None, False, False, generic)

    if challenge.session_key != (request.session.session_key or ""):
        return OTPRequestResult(None, False, False, generic)

    if challenge.consumed_at or challenge.invalidated_at:
        return OTPRequestResult(None, False, False, generic)

    cooldown = _otp_resend_seconds()
    if timezone.now() < challenge.last_sent_at + timedelta(seconds=cooldown):
        return OTPRequestResult(str(challenge.id), False, True, generic)

    user = get_login_eligible_user(normalized)
    if user is None:
        return OTPRequestResult(None, False, False, generic)

    _invalidate_login_challenges(email=normalized, exclude_id=challenge.pk)
    challenge.invalidated_at = timezone.now()
    challenge.save(update_fields=["invalidated_at"])

    plain_code = generate_otp_code()
    expires_at = timezone.now() + timedelta(seconds=_otp_expiry_seconds())
    new_challenge = OTPChallenge.objects.create(
        email=normalized,
        user=user,
        purpose=OTPPurpose.LOGIN,
        otp_digest=hash_otp_code(plain_code),
        expires_at=expires_at,
        session_key=request.session.session_key or "",
        last_sent_at=timezone.now(),
    )

    email_result = EmailService().send_template_email(
        template_base="login_otp",
        subject="Content Club — Your Login Verification Code",
        to=normalized,
        context={
            "otp_code": plain_code,
            "valid_minutes": max(1, _otp_expiry_seconds() // 60),
            "first_name": user.first_name or user.display_name,
        },
        raise_on_failure=False,
    )

    if not email_result.success:
        transaction.set_rollback(True)
        return OTPRequestResult(None, False, True, generic)

    return OTPRequestResult(str(new_challenge.id), True, True, generic)


@transaction.atomic
def verify_login_otp(*, request, challenge_id: str, code: str) -> OTPVerifyResult:
    normalized_code = (code or "").strip()
    if len(normalized_code) != 6 or not normalized_code.isdigit():
        return OTPVerifyResult(None, False, OTPErrorCode.INVALID)

    if not challenge_id:
        return OTPVerifyResult(None, False, OTPErrorCode.NOT_FOUND)

    email_for_limit = request.session.get("otp_email_hint", "")
    if is_otp_verify_blocked(request, email_for_limit or challenge_id):
        return OTPVerifyResult(None, False, OTPErrorCode.RATE_LIMITED)

    try:
        challenge = OTPChallenge.objects.select_for_update().get(pk=challenge_id)
    except OTPChallenge.DoesNotExist:
        record_otp_verify_failure(request, email_for_limit or challenge_id)
        return OTPVerifyResult(None, False, OTPErrorCode.NOT_FOUND)

    if challenge.purpose != OTPPurpose.LOGIN:
        record_otp_verify_failure(request, challenge.email)
        return OTPVerifyResult(None, False, OTPErrorCode.PURPOSE_MISMATCH)

    if challenge.session_key != (request.session.session_key or ""):
        record_otp_verify_failure(request, challenge.email)
        return OTPVerifyResult(None, False, OTPErrorCode.SESSION_MISMATCH)

    if challenge.consumed_at:
        record_otp_verify_failure(request, challenge.email)
        return OTPVerifyResult(None, False, OTPErrorCode.CONSUMED)

    if challenge.invalidated_at:
        record_otp_verify_failure(request, challenge.email)
        return OTPVerifyResult(None, False, OTPErrorCode.INVALIDATED)

    if timezone.now() >= challenge.expires_at:
        record_otp_verify_failure(request, challenge.email)
        return OTPVerifyResult(None, False, OTPErrorCode.EXPIRED)

    max_attempts = _otp_max_attempts()
    if challenge.attempt_count >= max_attempts:
        return OTPVerifyResult(None, False, OTPErrorCode.MAX_ATTEMPTS)

    user = challenge.user
    if user is None or not user.is_active or user.account_status != AccountStatus.ACTIVE:
        record_otp_verify_failure(request, challenge.email)
        return OTPVerifyResult(None, False, OTPErrorCode.USER_INACTIVE)

    if not verify_otp_code(normalized_code, challenge.otp_digest):
        challenge.attempt_count += 1
        challenge.save(update_fields=["attempt_count"])
        record_otp_verify_failure(request, challenge.email)
        return OTPVerifyResult(None, False, OTPErrorCode.INVALID)

    challenge.consumed_at = timezone.now()
    challenge.save(update_fields=["consumed_at"])
    return OTPVerifyResult(user, True, None)


def peek_resend_cooldown_remaining(challenge_id: str) -> int:
    if not challenge_id:
        return 0
    try:
        challenge = OTPChallenge.objects.get(pk=challenge_id)
    except OTPChallenge.DoesNotExist:
        return 0
    delta = challenge.last_sent_at + timedelta(seconds=_otp_resend_seconds()) - timezone.now()
    return max(0, int(delta.total_seconds()))