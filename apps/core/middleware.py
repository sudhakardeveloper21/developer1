"""Dashboard access control middleware."""

from urllib.parse import urlencode

from django.conf import settings
from django.shortcuts import redirect
from django.urls import reverse

from apps.accounts.routing import user_may_access_workspace


def _is_public_path(path: str) -> bool:
    public_prefixes = (
        "/accounts/activate",
        "/login",
        "/login/",
        "/login/otp",
        "/login/verify",
        "/forgot-password",
        "/forgot-password/verify",
        "/reset-password",
        "/register",
        "/access-denied",
        "/static/",
        "/media/",
    )
    if path in ("/",):
        return True
    if path.startswith("/services") or path.startswith("/packages") or path.startswith("/order"):
        return True
    if path.startswith("/admin/") and not path.startswith("/admin-portal"):
        return True
    return any(path.startswith(prefix) for prefix in public_prefixes)


def _workspace_for_path(path: str) -> str | None:
    if path.startswith("/admin-portal"):
        return "admin"
    if path.startswith("/employee"):
        return "employee"
    if path.startswith("/client"):
        return "client"
    return None


class DashboardAccessMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path
        workspace = _workspace_for_path(path)

        if workspace and not _is_public_path(path):
            if not request.user.is_authenticated:
                login_url = reverse(settings.LOGIN_URL)
                query = urlencode({"next": path})
                return redirect(f"{login_url}?{query}")

            if not user_may_access_workspace(request.user, workspace):
                return redirect(reverse("accounts:access_denied"))

        response = self.get_response(request)

        if workspace and request.user.is_authenticated:
            response["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response["Pragma"] = "no-cache"

        return response