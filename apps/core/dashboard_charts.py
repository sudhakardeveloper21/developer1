"""Chart.js datasets from PostgreSQL."""

from __future__ import annotations

from datetime import timedelta

from django.db.models import Count
from django.db.models.functions import TruncMonth
from django.utils import timezone

from apps.accounts.access import get_user_organization, org_filter
from apps.orders.models import Order, OrderWorkflowStage
from apps.tasks.models import Task, TaskStatus


def admin_charts(user) -> dict:
    org = get_user_organization(user)
    if org is None:
        return _empty_charts()
    orders = Order.objects.filter(organization=org)
    tasks = Task.objects.filter(organization=org)
    months = []
    counts = []
    since = timezone.now() - timedelta(days=180)
    monthly = (
        orders.filter(created_at__gte=since)
        .annotate(m=TruncMonth("created_at"))
        .values("m")
        .annotate(c=Count("id"))
        .order_by("m")
    )
    for row in monthly:
        months.append(row["m"].strftime("%b %Y") if row["m"] else "")
        counts.append(row["c"])
    status_dist = list(
        orders.values("workflow_stage").annotate(c=Count("id")).order_by("workflow_stage")
    )
    task_dist = list(tasks.values("status").annotate(c=Count("id")).order_by("status"))
    production_labels = ["Production", "Review", "Delivery", "Completed"]
    production_data = [
        orders.filter(workflow_stage=OrderWorkflowStage.PRODUCTION).count(),
        orders.filter(workflow_stage__in=[OrderWorkflowStage.QUALITY_REVIEW, OrderWorkflowStage.CLIENT_REVIEW]).count(),
        orders.filter(workflow_stage=OrderWorkflowStage.FINAL_DELIVERY).count(),
        orders.filter(workflow_stage=OrderWorkflowStage.COMPLETED).count(),
    ]
    return {
        "orders_trend": {"labels": months or ["—"], "data": counts or [0]},
        "task_status": {
            "labels": [r["status"] for r in task_dist] or ["none"],
            "data": [r["c"] for r in task_dist] or [0],
        },
        "order_status": {
            "labels": [r["workflow_stage"] for r in status_dist] or ["none"],
            "data": [r["c"] for r in status_dist] or [0],
        },
        "production_doughnut": {"labels": production_labels, "data": production_data},
    }


def _empty_charts():
    return {
        "orders_trend": {"labels": ["—"], "data": [0]},
        "task_status": {"labels": ["—"], "data": [0]},
        "order_status": {"labels": ["—"], "data": [0]},
        "production_doughnut": {"labels": ["—"], "data": [0]},
    }