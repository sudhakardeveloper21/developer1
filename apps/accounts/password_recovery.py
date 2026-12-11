"""Password recovery via email OTP — never logs the user in."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.sessions.models import Session
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import (
    AccountStatus,
    OTPChallenge,
    OTPPurpose,
    PasswordResetGrant,
    User,
)
from apps.accounts.otp import (
    OTPErrorCode,
    OTPRequestResult,
    OTPVerifyResult,
    _otp_expiry_seconds,
    _otp_max_attempts,
    _otp_resend_seconds,
    generate_otp_code,
    get_login_eligible_user,
    hash_otp_code,
    peek_resend_cooldown_remaining,
    verify_otp_code,
)
from apps.accounts.otp_rate_limit import (
    is_otp_request_blocked,
    is_otp_verify_blocked,
    record_otp_request_attempt,
    record_otp_verify_failure,
)
from apps.core.email import EmailService
from apps.core.models import ActivityEvent, ActivityLog

logger = logging.getLogger("apps.accounts.password_recovery")

GENERIC_REQUEST = (
    "If your account is eligible, a password recovery code has been sent to your email address."
)


def _grant_ttl_seconds() -> int:
    return int(getattr(settings, "PASSWORD_RESET_GRANT_SECONDS", 900))


def _invalidate_recovery_challenges(*, email: str, exclude_id=None) -> None:
    qs = OTPChallenge.objects.filter(
        email__iexact=email,
        purpose=OTPPurpose.PASSWORD_RESET,
        consumed_at__isnull=True,
        invalidated_at__isnull=True,
    )
    if exclude_id:
        qs = qs.exclude(pk=exclude_id)
    qs.update(invalidated_at=timezone.now())


@transaction.atomic
def issue_password_recovery_otp(*, request, email: str) -> OTPRequestResult:
    normalized = User.objects.normalize_email(email).strip().lower()
    if is_otp_request_blocked(request, normalized):
        record_otp_request_attempt(request, normalized)
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)

    record_otp_request_attempt(request, normalized)
    user = get_login_eligible_user(normalized)
    if user is None:
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)

    if not request.session.session_key:
        request.session.create()
    session_key = request.session.session_key or ""
    _invalidate_recovery_challenges(email=normalized)

    plain_code = generate_otp_code()
    expires_at = timezone.now() + timedelta(seconds=_otp_expiry_seconds())
    challenge = OTPChallenge.objects.create(
        email=normalized,
        user=user,
        purpose=OTPPurpose.PASSWORD_RESET,
        otp_digest=hash_otp_code(plain_code),
        expires_at=expires_at,
        session_key=session_key,
        last_sent_at=timezone.now(),
    )

    result = EmailService().send_template_email(
        template_base="password_recovery_otp",
        subject="Content Club — Password Recovery Code",
        to=normalized,
        context={
            "otp_code": plain_code,
            "valid_minutes": max(1, _otp_expiry_seconds() // 60),
            "first_name": user.first_name or user.display_name,
        },
        raise_on_failure=False,
    )
    if not result.success:
        logger.warning("Password recovery OTP email failed error=%s", result.error_message)
        transaction.set_rollback(True)
        return OTPRequestResult(None, False, True, GENERIC_REQUEST)

    return OTPRequestResult(str(challenge.id), True, True, GENERIC_REQUEST)


@transaction.atomic
def resend_password_recovery_otp(*, request, challenge_id: str) -> OTPRequestResult:
    if not challenge_id:
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)

    try:
        challenge = OTPChallenge.objects.select_for_update().get(pk=challenge_id)
    except OTPChallenge.DoesNotExist:
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)

    normalized = challenge.email
    if is_otp_request_blocked(request, normalized):
        record_otp_request_attempt(request, normalized)
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)

    record_otp_request_attempt(request, normalized)

    if challenge.purpose != OTPPurpose.PASSWORD_RESET:
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)
    if challenge.session_key != (request.session.session_key or ""):
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)
    if challenge.consumed_at or challenge.invalidated_at:
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)

    if timezone.now() < challenge.last_sent_at + timedelta(seconds=_otp_resend_seconds()):
        return OTPRequestResult(str(challenge.id), False, True, GENERIC_REQUEST)

    user = get_login_eligible_user(normalized)
    if user is None:
        return OTPRequestResult(None, False, False, GENERIC_REQUEST)

    _invalidate_recovery_challenges(email=normalized, exclude_id=challenge.pk)
    challenge.invalidated_at = timezone.now()
    challenge.save(update_fields=["invalidated_at"])

    plain_code = generate_otp_code()
    expires_at = timezone.now() + timedelta(seconds=_otp_expiry_seconds())
    new_challenge = OTPChallenge.objects.create(
        email=normalized,
        user=user,
        purpose=OTPPurpose.PASSWORD_RESET,
        otp_digest=hash_otp_code(plain_code),
        expires_at=expires_at,
        session_key=request.session.session_key or "",
        last_sent_at=timezone.now(),
    )

    result = EmailService().send_template_email(
        template_base="password_recovery_otp",
        subject="Content Club — Password Recovery Code",
        to=normalized,
        context={
            "otp_code": plain_code,
            "valid_minutes": max(1, _otp_expiry_seconds() // 60),
            "first_name": user.first_name or user.display_name,
        },
        raise_on_failure=False,
    )
    if not result.success:
        transaction.set_rollback(True)
        return OTPRequestResult(None, False, True, GENERIC_REQUEST)

    return OTPRequestResult(str(new_challenge.id), True, True, GENERIC_REQUEST)


@dataclass(frozen=True, slots=True)
class PasswordRecoveryVerifyResult:
    grant_id: str | None
    success: bool
    error_code: str | None = None


@transaction.atomic
def verify_password_recovery_otp(*, request, challenge_id: str, code: str) -> PasswordRecoveryVerifyResult:
    verify = _verify_recovery_challenge(request, challenge_id, code)
    if not verify.success or not verify.user:
        return PasswordRecoveryVerifyResult(None, False, verify.error_code)

    PasswordResetGrant.objects.filter(
        user=verify.user,
        consumed_at__isnull=True,
    ).update(consumed_at=timezone.now())

    grant = PasswordResetGrant.objects.create(
        user=verify.user,
        session_key=request.session.session_key or "",
        expires_at=timezone.now() + timedelta(seconds=_grant_ttl_seconds()),
    )
    return PasswordRecoveryVerifyResult(str(grant.id), True, None)


def _verify_recovery_challenge(request, challenge_id: str, code: str) -> OTPVerifyResult:
    normalized_code = (code or "").strip()
    if len(normalized_code) != 6 or not normalized_code.isdigit():
        return OTPVerifyResult(None, False, OTPErrorCode.INVALID)
    if not challenge_id:
        return OTPVerifyResult(None, False, OTPErrorCode.NOT_FOUND)

    hint = request.session.get("pr_email_hint", "")
    if is_otp_verify_blocked(request, hint or challenge_id):
        return OTPVerifyResult(None, False, OTPErrorCode.RATE_LIMITED)

    try:
        challenge = OTPChallenge.objects.select_for_update().get(pk=challenge_id)
    except OTPChallenge.DoesNotExist:
        record_otp_verify_failure(request, hint or challenge_id)
        return OTPVerifyResult(None, False, OTPErrorCode.NOT_FOUND)

    if challenge.purpose != OTPPurpose.PASSWORD_RESET:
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
    if challenge.attempt_count >= _otp_max_attempts():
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


def peek_recovery_resend_cooldown(challenge_id: str) -> int:
    return peek_resend_cooldown_remaining(challenge_id)


def clear_user_sessions(user: User) -> int:
    deleted = 0
    user_pk = str(user.pk)
    for session in Session.objects.all():
        try:
            data = session.get_decoded()
        except Exception:
            continue
        if data.get("_auth_user_id") == user_pk:
            session.delete()
            deleted += 1
    return deleted


@transaction.atomic
def complete_password_reset(*, request, grant_id: str, password: str) -> tuple[bool, str]:
    if not grant_id:
        return False, "Reset authorization is missing or expired."

    try:
        grant = PasswordResetGrant.objects.select_for_update().get(pk=grant_id)
    except PasswordResetGrant.DoesNotExist:
        return False, "Reset authorization is missing or expired."

    if grant.consumed_at:
        return False, "Reset authorization is missing or expired."
    if grant.session_key != (request.session.session_key or ""):
        return False, "Reset authorization is missing or expired."
    if timezone.now() >= grant.expires_at:
        return False, "Reset authorization has expired. Please start again."

    user = grant.user
    try:
        validate_password(password, user=user)
    except ValidationError as exc:
        return False, " ".join(exc.messages)

    user.set_password(password)
    user.save(update_fields=["password"])

    grant.consumed_at = timezone.now()
    grant.save(update_fields=["consumed_at"])

    _invalidate_recovery_challenges(email=user.email)
    clear_user_sessions(user)

    ActivityLog.objects.create(
        actor=user,
        event=ActivityEvent.PASSWORD_RESET,
        message="Password reset via recovery OTP",
    )

    EmailService().send_template_email(
        template_base="password_changed",
        subject="Content Club — Your Password Was Changed",
        to=user.email,
        context={"first_name": user.first_name or user.display_name},
        raise_on_failure=False,
    )
    return True, ""