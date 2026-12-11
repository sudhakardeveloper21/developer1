"""Post-login routing and workspace access (role from database only)."""

from django.urls import reverse

from apps.accounts.models import UserRole

ADMIN_ROLES = {UserRole.SUPER_ADMIN}

EMPLOYEE_ROLES = {
    UserRole.STUDIO_MANAGER,
    UserRole.SALES_EXECUTIVE,
    UserRole.ACCOUNT_MANAGER,
    UserRole.PRODUCER,
    UserRole.QUALITY_ANALYST,
}

CLIENT_ROLES = {UserRole.CLIENT}


def workspace_for_role(role: str) -> str:
    if role in ADMIN_ROLES:
        return "admin"
    if role in CLIENT_ROLES:
        return "client"
    if role in EMPLOYEE_ROLES:
        return "employee"
    return ""


def dashboard_url_name_for_user(user) -> str:
    role = getattr(user, "role", "")
    if role in ADMIN_ROLES:
        return "admin_portal:dashboard"
    if role in CLIENT_ROLES:
        return "client_portal:dashboard"
    if role in EMPLOYEE_ROLES:
        return "employee_portal:dashboard"
    return "accounts:access_denied"


def dashboard_reverse_for_user(user) -> str:
    name = dashboard_url_name_for_user(user)
    if name == "accounts:access_denied":
        return reverse(name)
    return reverse(name)


def user_may_access_workspace(user, workspace: str) -> bool:
    role = getattr(user, "role", "")
    if workspace == "admin":
        return role in ADMIN_ROLES
    if workspace == "employee":
        return role in EMPLOYEE_ROLES
    if workspace == "client":
        return role in CLIENT_ROLES
    return False