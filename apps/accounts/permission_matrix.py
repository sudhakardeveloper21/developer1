"""Read-only permission matrix for administrator UI."""

from __future__ import annotations

from apps.accounts.models import UserRole
from apps.accounts.permissions import Perm, permissions_for_role

_MODULES = (
    ("Clients", (Perm.CLIENT_MANAGE,)),
    ("Employees", (Perm.EMPLOYEE_MANAGE,)),
    ("Administrators", (Perm.ADMIN_MANAGE,)),
    ("Orders", (Perm.ORDER_MANAGE, Perm.ORDER_VIEW_ASSIGNED)),
    ("Tasks", (Perm.TASK_MANAGE, Perm.TASK_VIEW_ASSIGNED)),
    ("Services", (Perm.SERVICE_MANAGE,)),
    ("Payments", (Perm.ORDER_MANAGE,)),
    ("Contracts", (Perm.CLIENT_MANAGE,)),
    ("Settings", (Perm.ORG_SETTINGS,)),
)

_ACTIONS = (
    ("view", "View"),
    ("create", "Create"),
    ("edit", "Edit"),
    ("delete", "Delete"),
    ("approve", "Approve"),
    ("export", "Export"),
)


def _action_allowed(perms: frozenset[str], module_perms: tuple[str, ...], action: str) -> bool:
    manage = any(p in perms for p in module_perms)
    if action == "view":
        return manage or Perm.ORDER_VIEW_ASSIGNED in perms or Perm.TASK_VIEW_ASSIGNED in perms or Perm.CLIENT_VIEW_OWN in perms
    if action in {"create", "edit", "approve"}:
        return manage
    if action == "delete":
        return Perm.ADMIN_MANAGE in perms or Perm.ORG_SETTINGS in perms
    if action == "export":
        return Perm.ORG_SETTINGS in perms or Perm.ADMIN_MANAGE in perms
    return False


def matrix_for_role(role: str) -> list[dict]:
    perms = permissions_for_role(role)
    rows = []
    for module, mod_perms in _MODULES:
        cells = {
            action_key: _action_allowed(perms, mod_perms, action_key)
            for action_key, _ in _ACTIONS
        }
        rows.append({"module": module, "cells": cells})
    return rows


def matrix_for_user(user) -> list[dict]:
    return matrix_for_role(getattr(user, "role", ""))


def all_roles_summary() -> list[dict]:
    labels = {
        UserRole.SUPER_ADMIN: "Super Admin",
        UserRole.STUDIO_MANAGER: "Studio Manager",
        UserRole.SALES_EXECUTIVE: "Sales Executive",
        UserRole.ACCOUNT_MANAGER: "Account Manager",
        UserRole.PRODUCER: "Producer",
        UserRole.QUALITY_ANALYST: "Quality Analyst",
        UserRole.CLIENT: "Client",
    }
    return [
        {"role": role_value, "label": labels.get(role_value, role_value), "matrix": matrix_for_role(role_value)}
        for role_value, _ in UserRole.choices
    ]