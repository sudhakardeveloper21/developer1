"""Profile update and password change (all roles)."""

from __future__ import annotations

from django.conf import settings
from django.contrib import messages
from django.contrib.auth import update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.shortcuts import redirect
from django.views.decorators.http import require_POST

from apps.accounts.password_recovery import clear_user_sessions
from apps.accounts.routing import dashboard_reverse_for_user
from apps.core.email import EmailService
from apps.core.files.validation import validate_upload
from apps.core.models import NotificationType
from apps.core.notifications.service import notify


def _profile_redirect(user):
    return redirect(dashboard_reverse_for_user(user) or settings.LOGIN_URL)


@login_required
@require_POST
def update_profile(request):
    user = request.user
    user.first_name = (request.POST.get("first_name") or user.first_name)[:150]
    user.last_name = (request.POST.get("last_name") or user.last_name)[:150]
    user.phone = (request.POST.get("phone") or "")[:32]
    user.save(update_fields=["first_name", "last_name", "phone", "updated_at"])
    messages.success(request, "Profile updated.")
    return _profile_redirect(user)


@login_required
@require_POST
def upload_profile_image(request):
    user = request.user
    uploaded = request.FILES.get("profile_image")
    if not uploaded:
        messages.error(request, "No image selected.")
        return _profile_redirect(user)
    try:
        validate_upload(uploaded, category="image")
        user.profile_image.save(uploaded.name, uploaded, save=True)
        messages.success(request, "Profile image updated.")
    except (ValidationError, Exception) as exc:
        messages.error(request, str(exc))
    return _profile_redirect(user)


@login_required
@require_POST
def remove_profile_image(request):
    user = request.user
    if user.profile_image:
        user.profile_image.delete(save=False)
        user.profile_image = None
        user.save(update_fields=["profile_image"])
    messages.success(request, "Profile image removed.")
    return _profile_redirect(user)


@login_required
@require_POST
def change_password(request):
    user = request.user
    current = request.POST.get("current_password", "")
    new1 = request.POST.get("new_password", "")
    new2 = request.POST.get("confirm_password", "")
    if not user.check_password(current):
        messages.error(request, "Current password is incorrect.")
        return _profile_redirect(user)
    if new1 != new2:
        messages.error(request, "New passwords do not match.")
        return _profile_redirect(user)
    try:
        validate_password(new1, user=user)
    except ValidationError as exc:
        messages.error(request, " ".join(exc.messages))
        return _profile_redirect(user)
    user.set_password(new1)
    user.save(update_fields=["password"])
    update_session_auth_hash(request, user)
    clear_user_sessions(user)
    request.session.cycle_key()
    EmailService().send_template_email(
        template_base="password_changed",
        subject="Content Club — Your password was changed",
        to=user.email,
        context={"first_name": user.first_name or user.email},
        raise_on_failure=False,
    )
    from apps.accounts.access import get_user_organization

    org = get_user_organization(user)
    if org:
        notify(
            recipient=user,
            organization=org,
            notification_type=NotificationType.ACCOUNT,
            title="Password changed",
            message="Your password was changed successfully.",
            dedupe_key=f"pwd-changed-{user.pk}",
            send_email=False,
        )
    messages.success(request, "Password changed successfully.")
    return _profile_redirect(user)