"""Load admin detail pages from PostgreSQL."""

from __future__ import annotations

from django.shortcuts import get_object_or_404

from apps.accounts.access import get_user_organization, org_filter, user_can_access_order, user_can_access_task
from apps.accounts.models import AdministratorProfile, ClientProfile, EmployeeProfile, User
from apps.core.dashboard_stats import _activity_rows
from apps.core.models import Attachment
from apps.crm.portal_data import order_row, task_row
from apps.orders.models import Order
from apps.tasks.models import Task


def _org_client(user, public_id: str) -> ClientProfile:
    org = get_user_organization(user)
    return get_object_or_404(ClientProfile, organization=org, public_id=public_id)


def client_detail_context(user, client_id: str) -> dict | None:
    try:
        profile = _org_client(user, client_id)
    except Exception:
        return None
    u = profile.user
    record = {
        "id": profile.public_id,
        "user_id": str(u.pk),
        "first_name": u.first_name,
        "last_name": u.last_name,
        "name": u.display_name,
        "email": u.email,
        "phone": u.phone,
        "company": profile.company_name,
        "industry": profile.industry,
        "city": profile.city,
        "status": u.account_status,
    }
    orders = Order.objects.filter(client=profile).select_related("service", "package")[:5]
    order_rows = [order_row(o) for o in orders]
    return {
        "record": record,
        "orders": order_rows,
        "activity_logs": _activity_rows(user),
    }


def employee_detail_context(user, employee_id: str) -> dict | None:
    org = get_user_organization(user)
    profile = EmployeeProfile.objects.filter(organization=org, public_id=employee_id).select_related("user").first()
    if profile is None:
        return None
    u = profile.user
    record = {
        "employee_id": profile.public_id,
        "id": profile.public_id,
        "user_id": str(u.pk),
        "first_name": u.first_name,
        "last_name": u.last_name,
        "name": u.display_name,
        "email": u.email,
        "phone": u.phone,
        "designation": profile.designation,
        "department": profile.department,
        "role": u.role,
        "status": u.account_status,
        "workload_percent": 0,
    }
    tasks = Task.objects.filter(assigned_employee=profile).select_related("order")[:6]
    task_rows = [task_row(t) for t in tasks]
    return {"record": record, "tasks": task_rows, "activity_logs": _activity_rows(user)}


def administrator_detail_context(user, admin_id) -> dict | None:
    org = get_user_organization(user)
    profile = AdministratorProfile.objects.filter(organization=org, user_id=admin_id).select_related("user").first()
    if profile is None:
        return None
    u = profile.user
    record = {
        "id": str(u.pk),
        "name": u.display_name,
        "email": u.email,
        "phone": u.phone,
        "role": u.role,
        "department": profile.department,
        "status": u.account_status,
    }
    return {"record": record, "activity_logs": _activity_rows(user)}


def order_detail_context(user, order_id: str) -> dict | None:
    order = org_filter(Order.objects.select_related("client__user", "service", "package"), user).filter(
        public_id=order_id
    ).first()
    if order is None or not user_can_access_order(user, order):
        return None
    record = order_row(order)
    record["amount"] = order.total
    record["client_name"] = order.client.company_name
    tasks = Task.objects.filter(order=order).select_related("assigned_employee")[:20]
    task_rows = [task_row(t) for t in tasks]
    from apps.orders.workflow import permitted_next_stages

    history = [
        {
            "from_stage": h.from_stage,
            "to_stage": h.to_stage,
            "note": h.note,
            "timestamp": h.created_at.strftime("%Y-%m-%d %H:%M"),
            "actor": h.actor.display_name if h.actor_id else "System",
        }
        for h in order.status_history.select_related("actor")[:20]
    ]
    from apps.crm.portal_data import _attachment_list

    order_attachments = _attachment_list(order=order)
    return {
        "record": record,
        "tasks": task_rows,
        "activity_logs": _activity_rows(user),
        "order_next_stages": permitted_next_stages(user, order),
        "status_history": history,
        "order_attachments": order_attachments,
        "order_requirements": order.requirements or "",
    }


def task_detail_context(user, task_id: str) -> dict | None:
    task = org_filter(Task.objects.select_related("order", "client__user", "assigned_employee"), user).filter(
        public_id=task_id
    ).first()
    if task is None or not user_can_access_task(user, task):
        return None
    record = task_row(task)
    attachments = Attachment.objects.filter(task=task, deleted_at__isnull=True).order_by("-uploaded_at")[:20]
    record["attachments"] = [
        {
            "id": str(a.id),
            "name": a.original_filename,
            "download_url": f"/files/{a.id}/download/",
        }
        for a in attachments
    ]
    return {"record": record, "activity_logs": _activity_rows(user)}