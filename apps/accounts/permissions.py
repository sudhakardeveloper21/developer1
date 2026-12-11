"""Centralized role-based permissions (Version 2 default matrix)."""

from __future__ import annotations

from functools import wraps

from django.http import HttpResponseForbidden
from django.shortcuts import redirect

from apps.accounts.models import UserRole

# Permission codes — expand as CRM modules wire up
class Perm:
    ADMIN_MANAGE = "admin.manage"
    EMPLOYEE_MANAGE = "employee.manage"
    CLIENT_MANAGE = "client.manage"
    ORDER_MANAGE = "order.manage"
    TASK_MANAGE = "task.manage"
    SERVICE_MANAGE = "service.manage"
    ORG_SETTINGS = "org.settings"
    ORDER_VIEW_ASSIGNED = "order.view_assigned"
    TASK_VIEW_ASSIGNED = "task.view_assigned"
    CLIENT_VIEW_OWN = "client.view_own"


_ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    UserRole.SUPER_ADMIN: frozenset(
        {
            Perm.ADMIN_MANAGE,
            Perm.EMPLOYEE_MANAGE,
            Perm.CLIENT_MANAGE,
            Perm.ORDER_MANAGE,
            Perm.TASK_MANAGE,
            Perm.SERVICE_MANAGE,
            Perm.ORG_SETTINGS,
        }
    ),
    UserRole.STUDIO_MANAGER: frozenset(
        {
            Perm.EMPLOYEE_MANAGE,
            Perm.CLIENT_MANAGE,
            Perm.ORDER_MANAGE,
            Perm.TASK_MANAGE,
            Perm.SERVICE_MANAGE,
            Perm.ORDER_VIEW_ASSIGNED,
            Perm.TASK_VIEW_ASSIGNED,
        }
    ),
    UserRole.SALES_EXECUTIVE: frozenset(
        {Perm.CLIENT_MANAGE, Perm.ORDER_MANAGE, Perm.ORDER_VIEW_ASSIGNED},
    ),
    UserRole.ACCOUNT_MANAGER: frozenset(
        {Perm.CLIENT_MANAGE, Perm.ORDER_MANAGE, Perm.TASK_MANAGE, Perm.ORDER_VIEW_ASSIGNED},
    ),
    UserRole.PRODUCER: frozenset({Perm.TASK_VIEW_ASSIGNED, Perm.ORDER_VIEW_ASSIGNED}),
    UserRole.QUALITY_ANALYST: frozenset({Perm.TASK_VIEW_ASSIGNED}),
    UserRole.CLIENT: frozenset({Perm.CLIENT_VIEW_OWN}),
}


def permissions_for_role(role: str) -> frozenset[str]:
    return _ROLE_PERMISSIONS.get(role, frozenset())


def user_has_permission(user, permission: str) -> bool:
    if not user.is_authenticated:
        return False
    if getattr(user, "is_superuser", False):
        return True
    role = getattr(user, "role", "")
    return permission in permissions_for_role(role)


def require_permission(permission: str):
    def decorator(view_func):
        @wraps(view_func)
        def _wrapped(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return redirect("accounts:login")
            if not user_has_permission(request.user, permission):
                return HttpResponseForbidden("You do not have permission for this action.")
            return view_func(request, *args, **kwargs)

        return _wrapped

    return decorator