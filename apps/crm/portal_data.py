"""ORM-backed dicts for employee and client portal templates."""

from __future__ import annotations

from datetime import date

from django.utils import timezone

from apps.accounts.access import (
    client_visible_orders,
    employee_visible_orders,
    employee_visible_tasks,
    get_client_profile,
    get_employee_profile,
    org_filter,
)
from apps.orders.models import Order
from apps.tasks.models import Task, TaskStatus

_TASK_PROGRESS = {
    TaskStatus.DRAFT: 10,
    TaskStatus.SUBMITTED: 25,
    TaskStatus.IN_PRODUCTION: 55,
    TaskStatus.REVIEW: 75,
    TaskStatus.COMPLETED: 100,
    TaskStatus.CANCELLED: 0,
}

_STATUS_WORKFLOW = {
    TaskStatus.DRAFT: "task_submitted",
    TaskStatus.SUBMITTED: "task_submitted",
    TaskStatus.IN_PRODUCTION: "in_production",
    TaskStatus.REVIEW: "client_review",
    TaskStatus.COMPLETED: "completed",
    TaskStatus.CANCELLED: "task_submitted",
}


def task_progress(status: str) -> int:
    return _TASK_PROGRESS.get(status, 20)


def task_workflow_stage(status: str) -> str:
    return _STATUS_WORKFLOW.get(status, "task_submitted")


def _client_name(task: Task) -> str:
    try:
        return task.client.company_name or task.client.user.display_name
    except Exception:
        return ""


def task_row(task: Task, *, assigned_employee_id: str = "") -> dict:
    emp_id = assigned_employee_id
    if not emp_id and task.assigned_employee_id:
        emp_id = task.assigned_employee.public_id
    return {
        "id": task.public_id,
        "title": task.title,
        "description": task.description,
        "order_id": task.order.public_id,
        "client_id": task.client.public_id,
        "client_name": _client_name(task),
        "assigned_employee_id": emp_id,
        "status": task_workflow_stage(task.status),
        "raw_status": task.status,
        "priority": task.priority,
        "due_date": task.expected_delivery_date.isoformat() if task.expected_delivery_date else "",
        "progress": task_progress(task.status),
        "is_overdue": bool(
            task.expected_delivery_date
            and task.status not in {TaskStatus.COMPLETED, TaskStatus.CANCELLED}
            and task.expected_delivery_date < timezone.localdate()
        ),
    }


def order_row(order: Order) -> dict:
    return {
        "id": order.public_id,
        "title": order.title or order.package_snapshot_name,
        "client_id": order.client.public_id,
        "client_name": order.client.company_name,
        "service_name": order.service.name,
        "package_name": order.package_snapshot_name or order.package.name,
        "amount": order.total,
        "total": str(order.total),
        "status": order.workflow_stage,
        "lifecycle": order.lifecycle_stage,
        "priority": order.priority,
        "created_at": order.created_at.strftime("%Y-%m-%d"),
    }


def employee_tasks(user):
    qs = employee_visible_tasks(
        user,
        Task.objects.select_related("order", "client__user", "assigned_employee"),
    )
    emp = get_employee_profile(user)
    emp_id = emp.public_id if emp else ""
    return [task_row(t, assigned_employee_id=emp_id) for t in qs[:200]]


def employee_orders(user):
    qs = employee_visible_orders(user, Order.objects.select_related("client", "service", "package"))
    return [order_row(o) for o in qs[:100]]


def client_tasks(user):
    profile = get_client_profile(user)
    if profile is None:
        return []
    qs = Task.objects.filter(client=profile).select_related("order", "assigned_employee", "client__user")
    return [task_row(t) for t in qs[:200]]


def client_orders(user):
    profile = get_client_profile(user)
    if profile is None:
        return []
    qs = client_visible_orders(user, Order.objects.select_related("service", "package", "client"))
    return [order_row(o) for o in qs[:100]]


def client_profile_dict(user):
    profile = get_client_profile(user)
    if profile is None:
        return {}
    u = profile.user
    return {
        "id": profile.public_id,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "email": u.email,
        "phone": u.phone,
        "company": profile.company_name,
        "city": profile.city,
        "status": u.account_status,
        "joined_date": u.date_joined.strftime("%Y") if u.date_joined else "",
    }


def _attachment_list(*, task=None, order=None) -> list[dict]:
    from apps.core.models import Attachment

    qs = Attachment.objects.filter(deleted_at__isnull=True)
    if task is not None:
        qs = qs.filter(task=task)
    elif order is not None:
        qs = qs.filter(order=order)
    else:
        return []
    return [
        {"id": str(a.id), "name": a.original_filename, "download_url": f"/files/{a.id}/download/"}
        for a in qs.order_by("-uploaded_at")[:30]
    ]


def task_by_public_id(user, public_id: str) -> dict | None:
    qs = org_filter(Task.objects.select_related("order", "client__user", "assigned_employee"), user)
    task = qs.filter(public_id=public_id).first()
    if task is None:
        if user.role and hasattr(user, "role"):
            from apps.accounts.models import UserRole

            if user.role == UserRole.CLIENT:
                profile = get_client_profile(user)
                if profile:
                    task = Task.objects.filter(client=profile, public_id=public_id).select_related(
                        "order", "client__user", "assigned_employee"
                    ).first()
            elif get_employee_profile(user):
                task = employee_visible_tasks(
                    user,
                    Task.objects.filter(public_id=public_id).select_related(
                        "order", "client__user", "assigned_employee"
                    ),
                ).first()
    if task is None:
        return None
    row = task_row(task)
    row["attachments"] = _attachment_list(task=task)
    return row


def order_by_public_id(user, public_id: str) -> dict | None:
    qs = org_filter(Order.objects.select_related("client", "service", "package"), user)
    order = qs.filter(public_id=public_id).first()
    if order is None:
        profile = get_client_profile(user)
        if profile:
            order = Order.objects.filter(client=profile, public_id=public_id).select_related(
                "client", "service", "package"
            ).first()
    if order is None:
        return None
    return order_row(order)


def tasks_due_today(tasks: list[dict], today: date | None = None) -> list[dict]:
    today = today or timezone.localdate()
    iso = today.isoformat()
    return [t for t in tasks if t.get("due_date") == iso]