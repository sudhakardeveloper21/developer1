"""Order workflow stage transitions."""

from __future__ import annotations

from django.db import transaction

from apps.accounts.models import UserRole
from apps.orders.models import Order, OrderStatusHistory, OrderWorkflowStage

_ALLOWED: dict[str, set[str]] = {
    OrderWorkflowStage.SUBMITTED: {OrderWorkflowStage.REQUIREMENTS_REVIEW},
    OrderWorkflowStage.REQUIREMENTS_REVIEW: {OrderWorkflowStage.ASSIGNED, OrderWorkflowStage.SUBMITTED},
    OrderWorkflowStage.ASSIGNED: {OrderWorkflowStage.PRODUCTION, OrderWorkflowStage.REQUIREMENTS_REVIEW},
    OrderWorkflowStage.PRODUCTION: {OrderWorkflowStage.QUALITY_REVIEW, OrderWorkflowStage.ASSIGNED},
    OrderWorkflowStage.QUALITY_REVIEW: {OrderWorkflowStage.CLIENT_REVIEW, OrderWorkflowStage.PRODUCTION},
    OrderWorkflowStage.CLIENT_REVIEW: {OrderWorkflowStage.FINAL_DELIVERY, OrderWorkflowStage.QUALITY_REVIEW},
    OrderWorkflowStage.FINAL_DELIVERY: {OrderWorkflowStage.COMPLETED, OrderWorkflowStage.CLIENT_REVIEW},
    OrderWorkflowStage.COMPLETED: set(),
}


def user_may_transition_order(user, order: Order, to_stage: str) -> bool:
    role = getattr(user, "role", "")
    if role in {UserRole.SUPER_ADMIN, UserRole.STUDIO_MANAGER}:
        return True
    if role == UserRole.ACCOUNT_MANAGER:
        return to_stage in {
            OrderWorkflowStage.REQUIREMENTS_REVIEW,
            OrderWorkflowStage.ASSIGNED,
            OrderWorkflowStage.CLIENT_REVIEW,
        }
    if role == UserRole.PRODUCER:
        return to_stage in {OrderWorkflowStage.PRODUCTION, OrderWorkflowStage.QUALITY_REVIEW}
    if role == UserRole.QUALITY_ANALYST:
        return to_stage in {OrderWorkflowStage.QUALITY_REVIEW, OrderWorkflowStage.CLIENT_REVIEW}
    if role == UserRole.CLIENT:
        return to_stage in {OrderWorkflowStage.CLIENT_REVIEW, OrderWorkflowStage.FINAL_DELIVERY}
    return False


@transaction.atomic
def transition_order(*, order: Order, actor, to_stage: str, note: str = "") -> Order:
    current = order.workflow_stage
    allowed = _ALLOWED.get(current, set())
    if to_stage not in allowed:
        raise ValueError(f"Invalid transition from {current} to {to_stage}")
    if not user_may_transition_order(actor, order, to_stage):
        raise PermissionError("Not authorized for this transition")
    order.workflow_stage = to_stage
    if to_stage == OrderWorkflowStage.COMPLETED:
        from apps.orders.models import OrderStatus

        order.order_status = OrderStatus.COMPLETED
    order.save(update_fields=["workflow_stage", "order_status", "updated_at"])
    OrderStatusHistory.objects.create(
        order=order,
        from_stage=current,
        to_stage=to_stage,
        note=note[:255],
        actor=actor,
    )
    return order


def allowed_next_stages(order: Order) -> list[str]:
    return sorted(_ALLOWED.get(order.workflow_stage, set()))


def permitted_next_stages(user, order: Order) -> list[str]:
    return [s for s in allowed_next_stages(order) if user_may_transition_order(user, order, s)]