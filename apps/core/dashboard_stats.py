"""Real KPI and dashboard aggregates from PostgreSQL."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from apps.accounts.access import get_client_profile, get_employee_profile, get_user_organization, org_filter
from apps.accounts.models import AccountStatus, AdministratorProfile, ClientProfile, EmployeeProfile, UserRole
from apps.core.dashboard_charts import admin_charts
from apps.core.models import ActivityLog, Contract, Lead, PaymentRecord, PaymentStatus
from apps.crm import portal_data as pdata
from apps.orders.models import Order, OrderWorkflowStage
from apps.tasks.models import Task, TaskStatus


def _activity_rows(user, limit: int = 8) -> list[dict]:
    org = get_user_organization(user)
    if org is None:
        return []
    logs = ActivityLog.objects.filter(organization=org).select_related("actor")[:limit]
    return [
        {
            "actor": log.actor.display_name if log.actor_id else "System",
            "action": log.message or log.get_event_display(),
            "timestamp": log.created_at.strftime("%Y-%m-%d %H:%M"),
        }
        for log in logs
    ]


def _overdue_tasks_qs(org):
    today = timezone.localdate()
    return Task.objects.filter(
        organization=org,
        expected_delivery_date__lt=today,
    ).exclude(status__in=[TaskStatus.COMPLETED, TaskStatus.CANCELLED])


def _gross_margin(org, orders_qs) -> float:
    from apps.orders.models import CreditLog, TimeLog

    revenue = orders_qs.aggregate(t=Sum("subtotal"))["t"] or Decimal("0")
    minutes = TimeLog.objects.filter(order__organization=org).aggregate(t=Sum("minutes"))["t"] or 0
    credits = CreditLog.objects.filter(order__organization=org).aggregate(t=Sum("credits"))["t"] or 0
    hours = Decimal(minutes) / Decimal("60")
    margin = revenue - (hours * Decimal("450")) - (Decimal(credits) * Decimal("4.5"))
    return float(margin)


def admin_dashboard_kpis(user) -> dict:
    org = get_user_organization(user)
    if org is None:
        return {k: 0 for k in (
            "total_administrators", "total_employees", "active_employees", "total_clients", "active_clients",
            "total_orders", "active_orders", "completed_orders", "pending_orders", "total_tasks",
            "pending_tasks", "assigned_tasks", "completed_tasks", "overdue_tasks", "total_leads",
            "payment_records", "contracts", "order_value", "recorded_payments", "outstanding",
        )}
    admins = AdministratorProfile.objects.filter(organization=org).count()
    emp_total = EmployeeProfile.objects.filter(organization=org).count()
    emp_active = EmployeeProfile.objects.filter(
        organization=org, user__account_status=AccountStatus.ACTIVE, user__is_active=True
    ).count()
    clients_total = ClientProfile.objects.filter(organization=org).count()
    clients_active = ClientProfile.objects.filter(
        organization=org, user__account_status=AccountStatus.ACTIVE
    ).count()
    orders_qs = Order.objects.filter(organization=org)
    tasks_qs = Task.objects.filter(organization=org)
    active_orders = orders_qs.exclude(workflow_stage=OrderWorkflowStage.COMPLETED).count()
    order_value = orders_qs.aggregate(t=Sum("total"))["t"] or Decimal("0")
    recorded_rows = PaymentRecord.objects.filter(
        organization=org, status__in=[PaymentStatus.RECORDED, PaymentStatus.PAID, PaymentStatus.PARTIAL]
    )
    recorded = Decimal("0")
    for payment in recorded_rows:
        recorded += payment.amount_received if payment.amount_received else payment.amount
    return {
        "total_administrators": admins,
        "total_employees": emp_total,
        "active_employees": emp_active,
        "total_clients": clients_total,
        "active_clients": clients_active,
        "total_clients_legacy": clients_total,
        "active_employees_legacy": emp_active,
        "total_orders": orders_qs.count(),
        "active_orders": active_orders,
        "completed_orders": orders_qs.filter(workflow_stage=OrderWorkflowStage.COMPLETED).count(),
        "pending_orders": orders_qs.filter(workflow_stage=OrderWorkflowStage.SUBMITTED).count(),
        "total_tasks": tasks_qs.count(),
        "pending_tasks": tasks_qs.filter(status=TaskStatus.SUBMITTED).count(),
        "assigned_tasks": tasks_qs.filter(assigned_employee__isnull=False).exclude(
            status__in=[TaskStatus.COMPLETED, TaskStatus.CANCELLED]
        ).count(),
        "completed_tasks": tasks_qs.filter(status=TaskStatus.COMPLETED).count(),
        "active_tasks": tasks_qs.exclude(status__in=[TaskStatus.COMPLETED, TaskStatus.CANCELLED]).count(),
        "pending_approvals": tasks_qs.filter(status=TaskStatus.REVIEW).count(),
        "completed_projects": orders_qs.filter(workflow_stage=OrderWorkflowStage.COMPLETED).count(),
        "overdue_tasks": _overdue_tasks_qs(org).count(),
        "total_leads": Lead.objects.filter(organization=org).count(),
        "payment_records": PaymentRecord.objects.filter(organization=org).count(),
        "contracts": Contract.objects.filter(organization=org).count(),
        "order_value": float(order_value),
        "recorded_payments": float(recorded),
        "outstanding": float(max(order_value - recorded, Decimal("0"))),
        "demo_revenue": float(recorded),
        "gross_margin": _gross_margin(org, orders_qs),
        "active_subscriptions": org.subscriptions.filter(status="active").count() if hasattr(org, "subscriptions") else 0,
        "new_subscription_requests": org.subscription_applications.filter(status="new").count() if hasattr(org, "subscription_applications") else 0,
        "metrics_label": "Demo organization metrics" if org.name == "Content Club Demo" else "Organization metrics",
    }


def admin_dashboard_extra(user) -> dict:
    from apps.admin_portal import data as crm_data

    tasks = crm_data.tasks_for_user(user)
    return {
        "kpis": admin_dashboard_kpis(user),
        "charts": admin_charts(user),
        "recent_orders": crm_data.orders_for_user(user)[:6],
        "active_tasks": [t for t in tasks if t.get("status") not in ("completed", "cancelled")][:6],
        "pending_approvals": [t for t in tasks if t.get("status") == "client_review"][:5],
        "upcoming_deadlines": sorted([t for t in tasks if t.get("due_date")], key=lambda t: t["due_date"])[:5],
        "recent_activity": _activity_rows(user),
    }


def employee_dashboard_extra(user) -> dict:
    tasks = pdata.employee_tasks(user)
    orders = pdata.employee_orders(user)
    return {
        "my_tasks": tasks,
        "due_today": pdata.tasks_due_today(tasks),
        "overdue": [t for t in tasks if t.get("is_overdue")],
        "assigned_orders": orders[:8],
        "completed_count": len([t for t in tasks if t.get("raw_status") == TaskStatus.COMPLETED]),
        "pending_count": len([t for t in tasks if t.get("raw_status") == TaskStatus.SUBMITTED]),
        "recent_activity": _activity_rows(user, 5),
    }


def client_dashboard_extra(user) -> dict:
    orders = pdata.client_orders(user)
    tasks = pdata.client_tasks(user)
    active_pkg = ""
    if orders:
        active_pkg = orders[0].get("package_name", "")
    return {
        "orders": orders,
        "tasks": tasks,
        "pending_approvals": [t for t in tasks if t["status"] == "client_review"],
        "active_package_name": active_pkg,
        "completed_orders": [o for o in orders if o.get("status") == "completed"],
        "recent_activity": _activity_rows(user, 5),
    }