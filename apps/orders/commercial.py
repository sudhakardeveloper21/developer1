"""Documented order lifecycle, kept alongside the legacy workflow_stage field."""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from apps.accounts.models import UserRole
from apps.orders.models import (
    CreditLog,
    Deliverable,
    Order,
    OrderLifecycle,
    OrderStatus,
    OrderStatusHistory,
    OrderWorkflowStage,
    RevisionRequest,
    TimeLog,
)

LEGACY_TO_LIFECYCLE = {
    OrderWorkflowStage.SUBMITTED: OrderLifecycle.PAID,
    OrderWorkflowStage.REQUIREMENTS_REVIEW: OrderLifecycle.BRIEF_COMPLETE,
    OrderWorkflowStage.ASSIGNED: OrderLifecycle.QUEUED,
    OrderWorkflowStage.PRODUCTION: OrderLifecycle.IN_PRODUCTION,
    OrderWorkflowStage.QUALITY_REVIEW: OrderLifecycle.QA,
    OrderWorkflowStage.CLIENT_REVIEW: OrderLifecycle.DELIVERED,
    OrderWorkflowStage.FINAL_DELIVERY: OrderLifecycle.DELIVERED,
    OrderWorkflowStage.COMPLETED: OrderLifecycle.APPROVED,
}

LIFECYCLE_TO_LEGACY = {
    OrderLifecycle.PAID: OrderWorkflowStage.SUBMITTED,
    OrderLifecycle.BRIEF_COMPLETE: OrderWorkflowStage.REQUIREMENTS_REVIEW,
    OrderLifecycle.BRIEF_CHECKED: OrderWorkflowStage.REQUIREMENTS_REVIEW,
    OrderLifecycle.QUEUED: OrderWorkflowStage.ASSIGNED,
    OrderLifecycle.IN_PRODUCTION: OrderWorkflowStage.PRODUCTION,
    OrderLifecycle.QA: OrderWorkflowStage.QUALITY_REVIEW,
    OrderLifecycle.DELIVERED: OrderWorkflowStage.CLIENT_REVIEW,
    OrderLifecycle.APPROVED: OrderWorkflowStage.COMPLETED,
}

_ALLOWED = {
    OrderLifecycle.PAID: {OrderLifecycle.BRIEF_COMPLETE},
    OrderLifecycle.BRIEF_COMPLETE: {OrderLifecycle.BRIEF_CHECKED, OrderLifecycle.PAID},
    OrderLifecycle.BRIEF_CHECKED: {OrderLifecycle.QUEUED},
    OrderLifecycle.QUEUED: {OrderLifecycle.IN_PRODUCTION},
    OrderLifecycle.IN_PRODUCTION: {OrderLifecycle.QA},
    OrderLifecycle.QA: {OrderLifecycle.DELIVERED, OrderLifecycle.IN_PRODUCTION},
    OrderLifecycle.DELIVERED: {OrderLifecycle.APPROVED, OrderLifecycle.IN_PRODUCTION},
    OrderLifecycle.APPROVED: set(),
}

_ROLE_TARGETS = {
    UserRole.CLIENT: {OrderLifecycle.BRIEF_COMPLETE, OrderLifecycle.APPROVED, OrderLifecycle.IN_PRODUCTION},
    UserRole.ACCOUNT_MANAGER: {OrderLifecycle.BRIEF_CHECKED, OrderLifecycle.PAID},
    UserRole.STUDIO_MANAGER: {OrderLifecycle.QUEUED, OrderLifecycle.IN_PRODUCTION},
    UserRole.PRODUCER: {OrderLifecycle.IN_PRODUCTION, OrderLifecycle.QA},
    UserRole.QUALITY_ANALYST: {OrderLifecycle.DELIVERED, OrderLifecycle.IN_PRODUCTION},
    UserRole.SUPER_ADMIN: set(OrderLifecycle.values),
}


def add_working_days(start, days: int):
    current = start
    added = 0
    while added < days:
        current = current + timedelta(days=1)
        if current.weekday() < 5:
            added += 1
    return current


def ensure_lifecycle(order: Order) -> str:
    if order.lifecycle_stage:
        return order.lifecycle_stage
    return LEGACY_TO_LIFECYCLE.get(order.workflow_stage, OrderLifecycle.PAID)


def user_may_transition(user, order: Order, to_stage: str) -> bool:
    role = getattr(user, "role", "")
    if role == UserRole.SUPER_ADMIN:
        return True
    allowed = _ROLE_TARGETS.get(role, set())
    if to_stage not in allowed:
        return False
    if role == UserRole.QUALITY_ANALYST and to_stage == OrderLifecycle.DELIVERED:
        producer = order.assigned_producer
        if producer and producer.user_id == user.id:
            return False
    if role == UserRole.PRODUCER and to_stage == OrderLifecycle.QA:
        producer = order.assigned_producer
        if producer and producer.user_id != user.id:
            return False
    return True


@transaction.atomic
def transition_lifecycle(*, order: Order, actor, to_stage: str, note: str = "") -> Order:
    order = Order.objects.select_for_update().get(pk=order.pk)
    current = ensure_lifecycle(order)
    if to_stage not in _ALLOWED.get(current, set()):
        raise ValueError(f"Invalid lifecycle transition from {current} to {to_stage}")
    if not user_may_transition(actor, order, to_stage):
        raise PermissionError("Not authorized for this lifecycle transition")
    if to_stage == OrderLifecycle.APPROVED and current == OrderLifecycle.DELIVERED:
        pass
    order.lifecycle_stage = to_stage
    order.workflow_stage = LIFECYCLE_TO_LEGACY[to_stage]
    now = timezone.now()
    updates = ["lifecycle_stage", "workflow_stage", "updated_at"]
    if to_stage == OrderLifecycle.BRIEF_COMPLETE:
        order.brief_submitted_at = now
        if order.turnaround_snapshot:
            order.expected_delivery_date = add_working_days(timezone.localdate(), order.turnaround_snapshot)
            updates.append("expected_delivery_date")
        updates.append("brief_submitted_at")
    if to_stage == OrderLifecycle.DELIVERED:
        order.delivered_at = now
        order.auto_approve_on = add_working_days(timezone.localdate(), 5)
        updates.extend(["delivered_at", "auto_approve_on"])
        order.deliverables.filter(release_status=Deliverable.Release.QA).update(
            release_status=Deliverable.Release.RELEASED,
            client_visible=True,
        )
    if to_stage == OrderLifecycle.APPROVED:
        order.approved_at = now
        order.upsell_follow_up_on = timezone.localdate() + timedelta(days=14)
        order.order_status = OrderStatus.COMPLETED
        updates.extend(["approved_at", "upsell_follow_up_on", "order_status"])
    if to_stage == OrderLifecycle.IN_PRODUCTION:
        order.order_status = OrderStatus.IN_PROGRESS
        updates.append("order_status")
    order.save(update_fields=list(dict.fromkeys(updates)))
    OrderStatusHistory.objects.create(
        order=order,
        from_stage=current,
        to_stage=to_stage,
        note=(note or "lifecycle")[:255],
        actor=actor,
    )
    return order


def log_time(*, order: Order, employee, minutes: int, note: str = "") -> TimeLog:
    return TimeLog.objects.create(order=order, employee=employee, minutes=minutes, note=note[:255])


def log_credits(*, order: Order, employee, credits: int, note: str = "") -> CreditLog:
    row = CreditLog.objects.create(order=order, employee=employee, credits=credits, note=note[:255])
    used = order.credit_logs.aggregate(t=Sum("credits"))["t"] or 0
    budget = order.credit_budget_snapshot or 0
    if budget and used >= int(Decimal(budget) * Decimal("1.2")):
        order.credit_alert = True
        order.save(update_fields=["credit_alert", "updated_at"])
    return row


@transaction.atomic
def request_revision(*, order: Order, deliverable: Deliverable, actor, feedback: str) -> RevisionRequest:
    order = Order.objects.select_for_update().get(pk=order.pk)
    if ensure_lifecycle(order) != OrderLifecycle.DELIVERED:
        raise ValueError("Revisions can be requested only after delivery")
    if order.revisions_used >= order.revisions_allowed:
        return RevisionRequest.objects.create(
            order=order,
            deliverable=deliverable,
            requested_by=actor,
            feedback=feedback,
            extra_purchase_requested=True,
        )
    deliverable.release_status = Deliverable.Release.REVISION
    deliverable.client_visible = False
    deliverable.save(update_fields=["release_status", "client_visible"])
    order.revisions_used += 1
    order.save(update_fields=["revisions_used", "updated_at"])
    transition_lifecycle(order=order, actor=actor, to_stage=OrderLifecycle.IN_PRODUCTION, note="revision requested")
    return RevisionRequest.objects.create(
        order=order,
        deliverable=deliverable,
        requested_by=actor,
        feedback=feedback,
    )
