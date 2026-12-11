"""Normalized demo session user for dashboard header and profile pages (V1 UI)."""

from django.urls import reverse

from apps.core.mock import find_by_id

PROFILE_URL_NAMES = {
    "admin": "admin_portal:profile",
    "employee": "employee_portal:profile",
    "client": "client_portal:profile",
}

AVATAR_STATIC = "images/avatars/demo-user.svg"
CLIENT_DEMO_ID = "CLT-001"


def _initials(name: str) -> str:
    parts = [p for p in name.replace(".", " ").split() if p]
    if not parts:
        return "DU"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def build_demo_user(workspace: str, data: dict) -> dict:
    if workspace == "admin":
        person = data["users"]["administrators"][0]
        return {
            "display_name": person["name"],
            "email": person["email"],
            "phone": person["phone"],
            "role_label": person["role"].replace("_", " ").title(),
            "department": person["department"],
            "subtitle": person["department"],
            "status": person.get("status", "active"),
            "user_id": person["id"],
            "initials": _initials(person["name"]),
            "avatar_static": AVATAR_STATIC,
            "member_since": "January 2024",
            "location": "Mumbai, India",
        }

    if workspace == "employee":
        person = data["employees"][0]
        name = f"{person['first_name']} {person['last_name']}"
        return {
            "display_name": name,
            "email": person["email"],
            "phone": person["phone"],
            "role_label": person["designation"],
            "department": person["department"],
            "subtitle": person["designation"],
            "status": person.get("status", "active"),
            "user_id": person["employee_id"],
            "initials": _initials(name),
            "avatar_static": AVATAR_STATIC,
            "member_since": "March 2025",
            "location": person.get("work_location") or "Hybrid — Mumbai",
        }

    person = find_by_id(data["clients"], CLIENT_DEMO_ID) or data["clients"][0]
    name = f"{person['first_name']} {person['last_name']}"
    return {
        "display_name": name,
        "email": person["email"],
        "phone": person["phone"],
        "role_label": "Client account",
        "department": person.get("company", ""),
        "subtitle": person.get("company", ""),
        "status": person.get("status", "active"),
        "user_id": person["id"],
        "initials": _initials(name),
        "avatar_static": AVATAR_STATIC,
        "member_since": person.get("joined_date", "2026"),
        "location": person.get("city", ""),
    }


def profile_url_for(workspace: str) -> str:
    return reverse(PROFILE_URL_NAMES[workspace])


def demo_user_from_auth(user) -> dict:
    from apps.accounts.models import UserRole

    role_labels = dict(UserRole.choices)
    department = ""
    if hasattr(user, "administrator_profile"):
        try:
            department = user.administrator_profile.department
        except Exception:
            pass
    elif hasattr(user, "employee_profile"):
        try:
            department = user.employee_profile.department
        except Exception:
            pass
    elif hasattr(user, "client_profile"):
        try:
            department = user.client_profile.company_name
        except Exception:
            pass

    return {
        "display_name": user.display_name,
        "email": user.email,
        "phone": user.phone or "",
        "role_label": role_labels.get(user.role, user.role),
        "department": department,
        "subtitle": role_labels.get(user.role, ""),
        "status": user.account_status,
        "user_id": str(user.pk),
        "initials": _initials(user.display_name),
        "avatar_static": AVATAR_STATIC,
        "member_since": user.date_joined.strftime("%B %Y") if user.date_joined else "",
        "location": "",
    }


def attach_session_user(ctx: dict, workspace: str, data: dict, request=None) -> dict:
    if request is not None and getattr(request, "user", None) and request.user.is_authenticated:
        from apps.accounts.routing import workspace_for_role

        ws = workspace_for_role(request.user.role) or workspace
        ctx["demo_user"] = demo_user_from_auth(request.user)
        ctx["workspace"] = ws
        ctx["profile_url"] = profile_url_for(ws)
        return ctx
    ctx["demo_user"] = build_demo_user(workspace, data)
    ctx["profile_url"] = profile_url_for(workspace)
    return ctx