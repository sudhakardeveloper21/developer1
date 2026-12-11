"""Build list/detail dicts from PostgreSQL for admin templates."""

from __future__ import annotations

from apps.accounts.access import get_user_organization, org_filter
from apps.accounts.models import AdministratorProfile, ClientProfile, EmployeeProfile, User
from apps.core.models import Package, Service
from apps.orders.models import Order
from apps.tasks.models import Task


def _status(user: User) -> str:
    return user.account_status


def administrators_for_user(user):
    org = get_user_organization(user)
    if org is None:
        return []
    rows = []
    for profile in AdministratorProfile.objects.filter(organization=org).select_related("user"):
        u = profile.user
        rows.append(
            {
                "id": profile.user_id,
                "name": u.display_name,
                "email": u.email,
                "phone": u.phone,
                "role": u.role,
                "department": profile.department,
                "status": _status(u),
                "created_at": u.date_joined.strftime("%Y-%m-%d") if u.date_joined else "",
            }
        )
    return rows


def employees_for_user(user):
    org = get_user_organization(user)
    if org is None:
        return []
    rows = []
    for profile in EmployeeProfile.objects.filter(organization=org).select_related("user"):
        u = profile.user
        rows.append(
            {
                "id": profile.public_id,
                "employee_id": profile.public_id,
                "first_name": u.first_name,
                "last_name": u.last_name,
                "name": u.display_name,
                "email": u.email,
                "phone": u.phone,
                "role": u.role,
                "designation": profile.designation,
                "department": profile.department,
                "status": _status(u),
                "joining_date": profile.joining_date.isoformat() if profile.joining_date else "",
            }
        )
    return rows


def clients_for_user(user):
    org = get_user_organization(user)
    if org is None:
        return []
    rows = []
    for profile in ClientProfile.objects.filter(organization=org).select_related("user", "assigned_account_manager"):
        u = profile.user
        rows.append(
            {
                "id": profile.public_id,
                "name": u.display_name,
                "company": profile.company_name,
                "city": profile.city,
                "email": u.email,
                "phone": u.phone,
                "status": _status(u),
                "account_manager": profile.assigned_account_manager.public_id if profile.assigned_account_manager else "",
            }
        )
    return rows


def orders_for_user(user):
    qs = org_filter(Order.objects.select_related("client__user", "service", "package"), user)
    rows = []
    for order in qs[:500]:
        rows.append(
            {
                "id": order.public_id,
                "title": order.title or order.package_snapshot_name,
                "client_id": order.client.public_id,
                "client_name": order.client.company_name,
                "service": order.service.name,
                "package": order.package_snapshot_name or order.package.name,
                "status": order.workflow_stage,
                "priority": order.priority,
                "total": str(order.total),
                "created_at": order.created_at.strftime("%Y-%m-%d"),
            }
        )
    return rows


def tasks_for_user(user):
    from apps.crm.portal_data import task_row

    qs = org_filter(Task.objects.select_related("order", "client__user", "assigned_employee__user"), user)
    rows = []
    for task in qs[:500]:
        row = task_row(task)
        rows.append(
            {
                "id": row["id"],
                "title": row["title"],
                "order_id": row["order_id"],
                "status": row["status"],
                "priority": row["priority"],
                "assignee": task.assigned_employee.public_id if task.assigned_employee else "",
                "due_date": row["due_date"],
            }
        )
    return rows


def services_for_user(user):
    qs = Service.objects.all().order_by("sort_order", "name")
    return [
        {
            "id": s.slug,
            "slug": s.slug,
            "name": s.name,
            "description": s.description,
            "status": s.status,
        }
        for s in qs
    ]


def packages_for_user(user):
    qs = Package.objects.select_related("service").all().order_by("sort_order", "name")
    return [
        {
            "id": p.slug,
            "slug": p.slug,
            "name": p.name,
            "service": p.service.slug,
            "service_name": p.service.name,
            "price": str(p.base_price),
            "status": p.status,
        }
        for p in qs
    ]