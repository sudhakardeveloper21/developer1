"""Demo-only payment confirmation. Never calls a live gateway."""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone

from apps.core.models import PaymentRecord, PaymentStatus
from apps.orders.models import Order, OrderLifecycle, OrderStatus


def demo_payments_enabled() -> bool:
    return bool(getattr(settings, "DEMO_PAYMENT_SIMULATION", False))


def money(base: Decimal, gst_rate: Decimal) -> tuple[Decimal, Decimal, Decimal]:
    base = Decimal(base).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    gst = (base * Decimal(gst_rate) / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return base, gst, base + gst


@transaction.atomic
def simulate_payment(*, order: Order, actor, outcome: str, reference: str) -> PaymentRecord:
    if not demo_payments_enabled():
        raise PermissionDenied("Demo payment simulation is disabled outside local development.")
    if not reference.startswith("DEMO-"):
        raise ValueError("Demo payments must use a DEMO- reference.")
    package = order.package
    base, gst, total = money(order.package_snapshot_price or package.current_price, package.gst_rate)
    status = {
        "success": PaymentStatus.RECORDED,
        "pending": PaymentStatus.PENDING,
        "failed": PaymentStatus.FAILED,
        "refunded": PaymentStatus.REFUNDED,
    }.get(outcome)
    if status is None:
        raise ValueError("Unknown demo payment outcome")
    payment = PaymentRecord.objects.create(
        public_id=reference[:32],
        organization=order.organization,
        order=order,
        client=order.client,
        base_amount=base,
        gst_amount=gst,
        amount=total,
        is_demo=True,
        status=status,
        method="demo_simulator",
        reference=reference,
        recorded_at=timezone.now() if status == PaymentStatus.RECORDED else None,
        notes="DEMO payment. Not a live Razorpay transaction.",
        created_by=actor,
    )
    if status == PaymentStatus.RECORDED:
        order.gst_amount = gst
        order.subtotal = base
        order.total = total
        order.lifecycle_stage = OrderLifecycle.PAID
        order.order_status = OrderStatus.CONFIRMED
        order.is_demo = True
        order.save(update_fields=["gst_amount", "subtotal", "total", "lifecycle_stage", "order_status", "is_demo", "updated_at"])
    return payment
