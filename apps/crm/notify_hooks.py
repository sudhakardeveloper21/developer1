"""Email/in-app notification hooks for CRM events."""

from __future__ import annotations

from django.conf import settings

from apps.core.models import NotificationType
from apps.core.notifications.service import notify


def _base() -> str:
    return settings.APP_URL.rstrip("/")


def notify_order_created(*, order, actor, organization):
    client = order.client.user
    notify(
        recipient=client,
        organization=organization,
        notification_type=NotificationType.ORDER,
        title=f"Order {order.public_id} confirmed",
        message=f"Your order for {order.package_snapshot_name or order.package.name} was received.",
        action_url=f"{_base()}/client/orders/{order.public_id}/",
        related_public_id=order.public_id,
        dedupe_key=f"order-created-{order.public_id}",
        send_email=True,
        email_template="order_confirmation",
        email_subject=f"Order {order.public_id} confirmation",
        email_context={"order_id": order.public_id, "package_name": order.package_snapshot_name},
    )


def notify_task_assigned(*, task, employee, organization, reassignment: bool = False):
    if employee is None:
        return
    user = employee.user
    key = f"task-assign-{task.public_id}-{employee.public_id}"
    if reassignment:
        key = f"task-reassign-{task.public_id}-{employee.public_id}"
    notify(
        recipient=user,
        organization=organization,
        notification_type=NotificationType.TASK,
        title=f"Task {'reassigned' if reassignment else 'assigned'}: {task.public_id}",
        message=task.title,
        action_url=f"{_base()}/employee/tasks/{task.public_id}/",
        related_public_id=task.public_id,
        dedupe_key=key,
        send_email=True,
        email_template="task_assignment",
        email_subject=f"Task {task.public_id} — {'reassigned' if reassignment else 'assigned'}",
        email_context={"task_id": task.public_id, "title": task.title},
    )


def notify_deliverable_ready(*, task, organization, attachment_name: str):
    client_user = task.client.user
    notify(
        recipient=client_user,
        organization=organization,
        notification_type=NotificationType.DELIVERABLE,
        title=f"Deliverable ready — {task.public_id}",
        message=attachment_name,
        action_url=f"{_base()}/client/tasks/{task.public_id}/",
        related_public_id=task.public_id,
        dedupe_key=f"deliverable-{task.public_id}-{attachment_name[:40]}",
        send_email=True,
        email_template="deliverable_ready",
        email_subject=f"Deliverable available for {task.public_id}",
    )


def notify_order_completed(*, order, organization):
    notify(
        recipient=order.client.user,
        organization=organization,
        notification_type=NotificationType.ORDER,
        title=f"Order {order.public_id} completed",
        message="Your order has been marked completed.",
        action_url=f"{_base()}/client/orders/{order.public_id}/",
        related_public_id=order.public_id,
        dedupe_key=f"order-completed-{order.public_id}",
        send_email=True,
        email_template="order_completion",
        email_subject=f"Order {order.public_id} completed",
    )