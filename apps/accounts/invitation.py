"""Account invitation tokens (activation / password setup)."""

from __future__ import annotations

import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import AccountInvitation, AccountStatus, User
from apps.accounts.password_recovery import clear_user_sessions
from apps.core.email import EmailService
from apps.core.models import ActivityEvent, ActivityLog


def _ttl_hours() -> int:
    return int(getattr(settings, "ACCOUNT_INVITATION_TTL_HOURS", 72))


def _token() -> str:
    return secrets.token_urlsafe(32)


@transaction.atomic
def create_invitation(*, user: User, invited_by: User | None, purpose: str) -> AccountInvitation:
    AccountInvitation.objects.filter(user=user, consumed_at__isnull=True).update(
        consumed_at=timezone.now()
    )
    return AccountInvitation.objects.create(
        user=user,
        token=_token(),
        purpose=purpose,
        expires_at=timezone.now() + timedelta(hours=_ttl_hours()),
        invited_by=invited_by,
    )


def send_invitation_email(invitation: AccountInvitation) -> bool:
    user = invitation.user
    path = reverse("accounts:activate_account", kwargs={"token": invitation.token})
    link = f"{settings.APP_URL.rstrip('/')}{path}"
    result = EmailService().send_template_email(
        template_base="account_invitation",
        subject="Activate Your Content Club Account",
        to=user.email,
        context={
            "first_name": user.first_name or user.email,
            "activation_link": link,
            "expires_hours": _ttl_hours(),
            "package_name": "",
        },
        raise_on_failure=False,
    )
    return result.success


def get_valid_invitation(token: str) -> AccountInvitation | None:
    try:
        inv = AccountInvitation.objects.select_related("user").get(token=token)
    except AccountInvitation.DoesNotExist:
        return None
    if inv.consumed_at or timezone.now() >= inv.expires_at:
        return None
    return inv


@transaction.atomic
def activate_account(*, invitation: AccountInvitation, password: str) -> User:
    user = invitation.user
    validate_password(password, user=user)
    user.set_password(password)
    user.account_status = AccountStatus.ACTIVE
    user.is_active = True
    user.email_verified = True
    user.save()
    invitation.consumed_at = timezone.now()
    invitation.save(update_fields=["consumed_at"])
    ActivityLog.objects.create(
        actor=user,
        event=ActivityEvent.ACCOUNT_CREATED,
        message="Account activated via invitation",
    )
    from apps.core.models import SubscriptionApplication

    SubscriptionApplication.objects.filter(client__user=user).exclude(
        status=SubscriptionApplication.Status.ACTIVATED
    ).update(status=SubscriptionApplication.Status.ACTIVATED, activated_at=timezone.now())
    return user


def user_may_use_otp_login(user: User) -> bool:
    return user.is_active and user.account_status == AccountStatus.ACTIVE