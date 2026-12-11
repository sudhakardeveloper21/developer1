"""Notification queries for UI."""

from __future__ import annotations

from django.db.models import Q

from apps.accounts.access import get_user_organization
from apps.accounts.routing import workspace_for_role
from apps.core.models import InAppNotification


def unread_count(user) -> int:
    org = get_user_organization(user)
    if org is None:
        return 0
    return InAppNotification.objects.filter(
        organization=org,
        recipient=user,
        read_at__isnull=True,
    ).count()


def header_notifications(user, *, limit: int = 5) -> list[dict]:
    org = get_user_organization(user)
    if org is None:
        return []
    ws = workspace_for_role(getattr(user, "role", "")) or ""
    qs = InAppNotification.objects.filter(organization=org, recipient=user).order_by("-created_at")
    if ws:
        qs = qs.filter(workspace=ws)
    rows = []
    for n in qs[:limit]:
        rows.append(
            {
                "id": str(n.id),
                "title": n.title,
                "message": n.message,
                "time": n.created_at.strftime("%Y-%m-%d %H:%M"),
                "read": bool(n.read_at),
                "action_url": n.action_url,
            }
        )
    return rows


def list_notifications(user, *, read_filter: str = "", page: int = 1, per_page: int = 25) -> dict:
    from apps.crm.listing import paginate_records

    org = get_user_organization(user)
    if org is None:
        return {"records": [], "pagination": {}}
    qs = InAppNotification.objects.filter(organization=org, recipient=user).order_by("-created_at")
    if read_filter == "unread":
        qs = qs.filter(read_at__isnull=True)
    elif read_filter == "read":
        qs = qs.filter(read_at__isnull=False)
    records = [
        {
            "id": str(n.id),
            "title": n.title,
            "workspace": n.workspace,
            "time": n.created_at.strftime("%Y-%m-%d %H:%M"),
            "read": bool(n.read_at),
        }
        for n in qs[:500]
    ]
    return paginate_records(records, page=page, per_page=per_page)


def enrich_dashboard_notifications(ctx: dict, request) -> dict:
    user = request.user
    if not user.is_authenticated:
        ctx["notifications"] = []
        ctx["notification_unread_count"] = 0
        return ctx
    ctx["notifications"] = header_notifications(user)
    ctx["notification_unread_count"] = unread_count(user)
    return ctx