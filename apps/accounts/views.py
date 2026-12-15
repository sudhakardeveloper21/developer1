from django.conf import settings
from django.contrib import messages
from django.contrib.auth import authenticate
from django.contrib.auth import login as auth_login
from django.contrib.auth import logout as auth_logout
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.accounts.forms import (
    ForgotPasswordForm,
    LoginForm,
    OTPRequestForm,
    OTPVerifyForm,
    ResetPasswordForm,
)
from apps.accounts.invitation import activate_account as complete_activation, get_valid_invitation
from apps.accounts.password_recovery import (
    complete_password_reset,
    issue_password_recovery_otp,
    peek_recovery_resend_cooldown,
    resend_password_recovery_otp,
    verify_password_recovery_otp,
)
from apps.accounts.otp import (
    OTPErrorCode,
    issue_login_otp,
    peek_resend_cooldown_remaining,
    resend_login_otp,
    verify_login_otp,
)
from apps.accounts.rate_limit import clear_login_attempts, is_login_blocked, record_failed_login
from apps.accounts.routing import dashboard_reverse_for_user
from apps.core.models import ActivityEvent, ActivityLog


INVALID_CREDENTIALS_MSG = "Invalid email or password."
RATE_LIMIT_MSG = "Too many login attempts. Please try again later."
OTP_GENERIC_REQUEST_MSG = (
    "If your account is eligible, a verification code has been sent to your email address."
)
OTP_VERIFY_INVALID_MSG = "Invalid or expired verification code."
OTP_VERIFY_MAX_MSG = "Too many incorrect attempts. Request a new code to continue."
OTP_VERIFY_RATE_MSG = "Too many verification attempts. Please try again later."
OTP_RESEND_WAIT_MSG = "Please wait before requesting another code."
OTP_RESEND_GENERIC_MSG = OTP_GENERIC_REQUEST_MSG

OTP_SESSION_CHALLENGE = "otp_challenge_id"
OTP_SESSION_EMAIL_HINT = "otp_email_hint"
PR_SESSION_CHALLENGE = "pr_challenge_id"
PR_SESSION_EMAIL_HINT = "pr_email_hint"
PR_SESSION_GRANT = "pr_grant_id"


def _safe_redirect_target(request, fallback: str):
    candidate = request.GET.get("next") or request.POST.get("next")
    if candidate and url_has_allowed_host_and_scheme(
        url=candidate,
        allowed_hosts={request.get_host()},
        require_https=request.is_secure(),
    ):
        return candidate
    return fallback


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
def login(request):
    if request.user.is_authenticated:
        return redirect(_safe_redirect_target(request, dashboard_reverse_for_user(request.user)))

    form = LoginForm(request.POST or None)
    if request.method == "POST":
        if form.is_valid():
            email = form.cleaned_data["email"]
            password = form.cleaned_data["password"]
            if is_login_blocked(request, email):
                form.add_error(None, RATE_LIMIT_MSG)
            else:
                user = authenticate(request, username=email, password=password)
                if user is None:
                    record_failed_login(request, email)
                    form.add_error(None, INVALID_CREDENTIALS_MSG)
                else:
                    clear_login_attempts(request, email)
                    auth_login(request, user)
                    request.session.set_expiry(settings.SESSION_COOKIE_AGE)
                    ActivityLog.objects.create(
                        actor=user,
                        event=ActivityEvent.LOGIN,
                        message="Password login",
                    )
                    messages.success(request, "Signed in successfully.")
                    return redirect(
                        _safe_redirect_target(request, dashboard_reverse_for_user(user)),
                    )

    return render(
        request,
        "authentication/login.html",
        {"form": form, "next": request.GET.get("next", "")},
    )


def _clear_otp_session(request):
    for key in (OTP_SESSION_CHALLENGE, OTP_SESSION_EMAIL_HINT):
        request.session.pop(key, None)


def _bind_otp_session(request, *, challenge_id: str, email: str):
    request.session[OTP_SESSION_CHALLENGE] = challenge_id
    request.session[OTP_SESSION_EMAIL_HINT] = email


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
def login_otp(request):
    if request.user.is_authenticated:
        return redirect(_safe_redirect_target(request, dashboard_reverse_for_user(request.user)))

    form = OTPRequestForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        email = form.cleaned_data["email"]
        request.session[OTP_SESSION_EMAIL_HINT] = email
        result = issue_login_otp(request=request, email=email)
        if result.challenge_id and result.email_sent:
            request.session[OTP_SESSION_CHALLENGE] = result.challenge_id
        else:
            request.session.pop(OTP_SESSION_CHALLENGE, None)
        messages.info(request, result.generic_message)
        return redirect("accounts:login_verify")

    return render(
        request,
        "authentication/login_otp.html",
        {"form": form, "next": request.GET.get("next", "")},
    )


def _verify_context(request, form, *, error_message: str = ""):
    challenge_id = request.session.get(OTP_SESSION_CHALLENGE, "")
    return {
        "form": form,
        "next": request.GET.get("next", ""),
        "otp_email_hint": request.session.get(OTP_SESSION_EMAIL_HINT, ""),
        "resend_cooldown": peek_resend_cooldown_remaining(challenge_id),
        "resend_seconds": settings.OTP_RESEND_SECONDS,
        "error_message": error_message,
        "can_resend": bool(challenge_id),
    }


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
def login_verify(request):
    if request.user.is_authenticated:
        return redirect(_safe_redirect_target(request, dashboard_reverse_for_user(request.user)))

    form = OTPVerifyForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        challenge_id = request.session.get(OTP_SESSION_CHALLENGE, "")
        verify_result = verify_login_otp(
            request=request,
            challenge_id=challenge_id,
            code=form.cleaned_data["otp"],
        )
        if verify_result.success and verify_result.user:
            user = verify_result.user
            auth_login(
                request,
                user,
                backend=settings.AUTHENTICATION_BACKENDS[0],
            )
            request.session.set_expiry(settings.SESSION_COOKIE_AGE)
            _clear_otp_session(request)
            ActivityLog.objects.create(
                actor=user,
                event=ActivityEvent.LOGIN,
                message="Email OTP login",
            )
            messages.success(request, "Signed in successfully.")
            return redirect(
                _safe_redirect_target(request, dashboard_reverse_for_user(user)),
            )

        error_msg = OTP_VERIFY_INVALID_MSG
        code = verify_result.error_code
        if code == OTPErrorCode.MAX_ATTEMPTS:
            error_msg = OTP_VERIFY_MAX_MSG
        elif code == OTPErrorCode.RATE_LIMITED:
            error_msg = OTP_VERIFY_RATE_MSG
        elif code == OTPErrorCode.EXPIRED:
            error_msg = "This verification code has expired. Request a new code."
        return render(
            request,
            "authentication/login_verify.html",
            _verify_context(request, form, error_message=error_msg),
            status=400 if code else 400,
        )

    return render(request, "authentication/login_verify.html", _verify_context(request, form))


@never_cache
@require_POST
@csrf_protect
def login_otp_resend(request):
    if request.user.is_authenticated:
        return redirect(dashboard_reverse_for_user(request.user))

    challenge_id = request.session.get(OTP_SESSION_CHALLENGE, "")
    result = resend_login_otp(request=request, challenge_id=challenge_id)

    if result.challenge_id and result.email_sent:
        _bind_otp_session(
            request,
            challenge_id=result.challenge_id,
            email=request.session.get(OTP_SESSION_EMAIL_HINT, ""),
        )
        messages.info(request, OTP_RESEND_GENERIC_MSG)
    elif result.eligible_user and not result.email_sent:
        messages.error(request, "We could not send a verification code right now. Try again shortly.")
    else:
        messages.info(request, OTP_RESEND_GENERIC_MSG)

    return redirect("accounts:login_verify")


def _clear_password_recovery_session(request):
    for key in (PR_SESSION_CHALLENGE, PR_SESSION_EMAIL_HINT, PR_SESSION_GRANT):
        request.session.pop(key, None)


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
def forgot_password(request):
    if request.user.is_authenticated:
        return redirect(dashboard_reverse_for_user(request.user))

    form = ForgotPasswordForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        email = form.cleaned_data["email"]
        request.session[PR_SESSION_EMAIL_HINT] = email
        result = issue_password_recovery_otp(request=request, email=email)
        if result.challenge_id and result.email_sent:
            request.session[PR_SESSION_CHALLENGE] = result.challenge_id
        else:
            request.session.pop(PR_SESSION_CHALLENGE, None)
        request.session.pop(PR_SESSION_GRANT, None)
        messages.info(request, result.generic_message)
        return redirect("accounts:forgot_password_verify")

    return render(request, "authentication/forgot_password.html", {"form": form})


def _forgot_verify_context(request, form, *, error_message: str = ""):
    challenge_id = request.session.get(PR_SESSION_CHALLENGE, "")
    return {
        "form": form,
        "otp_email_hint": request.session.get(PR_SESSION_EMAIL_HINT, ""),
        "resend_cooldown": peek_recovery_resend_cooldown(challenge_id),
        "resend_seconds": settings.OTP_RESEND_SECONDS,
        "error_message": error_message,
        "can_resend": bool(challenge_id),
    }


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
def forgot_password_verify(request):
    if request.user.is_authenticated:
        return redirect(dashboard_reverse_for_user(request.user))

    form = OTPVerifyForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        challenge_id = request.session.get(PR_SESSION_CHALLENGE, "")
        result = verify_password_recovery_otp(
            request=request,
            challenge_id=challenge_id,
            code=form.cleaned_data["otp"],
        )
        if result.success and result.grant_id:
            request.session[PR_SESSION_GRANT] = result.grant_id
            request.session.pop(PR_SESSION_CHALLENGE, None)
            messages.success(request, "Verification successful. Choose a new password.")
            return redirect("accounts:reset_password")

        error_msg = OTP_VERIFY_INVALID_MSG
        if result.error_code == OTPErrorCode.MAX_ATTEMPTS:
            error_msg = OTP_VERIFY_MAX_MSG
        elif result.error_code == OTPErrorCode.RATE_LIMITED:
            error_msg = OTP_VERIFY_RATE_MSG
        elif result.error_code == OTPErrorCode.EXPIRED:
            error_msg = "This verification code has expired. Request a new code."
        return render(
            request,
            "authentication/forgot_password_verify.html",
            _forgot_verify_context(request, form, error_message=error_msg),
            status=400,
        )

    return render(
        request,
        "authentication/forgot_password_verify.html",
        _forgot_verify_context(request, form),
    )


@never_cache
@require_POST
@csrf_protect
def forgot_password_resend(request):
    challenge_id = request.session.get(PR_SESSION_CHALLENGE, "")
    result = resend_password_recovery_otp(request=request, challenge_id=challenge_id)
    if result.challenge_id and result.email_sent:
        request.session[PR_SESSION_CHALLENGE] = result.challenge_id
        messages.info(request, result.generic_message)
    else:
        messages.info(request, result.generic_message)
    return redirect("accounts:forgot_password_verify")


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
def reset_password(request):
    if request.user.is_authenticated:
        return redirect(dashboard_reverse_for_user(request.user))

    if not request.session.get(PR_SESSION_GRANT):
        messages.error(request, "Start password recovery from the forgot password page.")
        return redirect("accounts:forgot_password")

    form = ResetPasswordForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        grant_id = request.session.get(PR_SESSION_GRANT, "")
        ok, error = complete_password_reset(
            request=request,
            grant_id=grant_id,
            password=form.cleaned_data["password1"],
        )
        if ok:
            _clear_password_recovery_session(request)
            messages.success(request, "Your password has been updated. Please sign in.")
            return redirect("accounts:login")
        form.add_error(None, error)

    return render(request, "authentication/reset_password.html", {"form": form})


def register(request):
    return render(request, "authentication/register.html")


def access_denied(request):
    return render(request, "errors/403.html", status=403)


@require_POST
@csrf_protect
def demo_workspace(request):
    if not settings.V1_DEMO_MODE:
        return redirect("accounts:login")
    workspace = request.POST.get("workspace", "admin")
    request.session["demo_workspace"] = workspace
    mapping = {
        "admin": "admin_portal:dashboard",
        "employee": "employee_portal:dashboard",
        "client": "client_portal:dashboard",
    }
    return redirect(mapping.get(workspace, "admin_portal:dashboard"))


@require_GET
def demo_workspace_get(request, workspace):
    if not settings.V1_DEMO_MODE:
        return redirect("accounts:login")
    request.session["demo_workspace"] = workspace
    mapping = {
        "admin": reverse("admin_portal:dashboard"),
        "employee": reverse("employee_portal:dashboard"),
        "client": reverse("client_portal:dashboard"),
    }
    return redirect(mapping.get(workspace, reverse("admin_portal:dashboard")))


@never_cache
@require_http_methods(["GET", "POST"])
@csrf_protect
def activate_account(request, token: str):
    invitation = get_valid_invitation(token)
    if invitation is None:
        messages.error(request, "This activation link is invalid or expired.")
        return redirect("accounts:login")
    form = ResetPasswordForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        from django.core.exceptions import ValidationError

        try:
            complete_activation(
                invitation=invitation,
                password=form.cleaned_data["password1"]
            )
        except ValidationError as exc:
            form.add_error("password1", exc)
            for error in exc.messages:
                messages.error(request, error)
        else:
            messages.success(request, "Account activated. You can sign in now.")
            return redirect("accounts:login")
    return render(request, "authentication/reset_password.html", {"form": form, "activation": True})


@require_POST
@csrf_protect
def logout_view(request):
    user = request.user if request.user.is_authenticated else None
    if user:
        ActivityLog.objects.create(actor=user, event=ActivityEvent.LOGOUT, message="User logout")
    auth_logout(request)
    messages.info(request, "You have been signed out.")
    return redirect(settings.LOGOUT_REDIRECT_URL)


def post_login_redirect(request):
    if not request.user.is_authenticated:
        return redirect("accounts:login")
    return redirect(dashboard_reverse_for_user(request.user))


# Legacy name for URLconf
logout = logout_view