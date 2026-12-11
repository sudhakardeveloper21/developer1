from __future__ import annotations

import uuid

from django.conf import settings
from django.db import models


class OrderWorkflowStage(models.TextChoices):
    SUBMITTED = "submitted", "Submitted"
    REQUIREMENTS_REVIEW = "requirements_review", "Requirements Review"
    ASSIGNED = "assigned", "Assigned"
    PRODUCTION = "production", "Production"
    QUALITY_REVIEW = "quality_review", "Quality Review"
    CLIENT_REVIEW = "client_review", "Client Review"
    FINAL_DELIVERY = "final_delivery", "Final Delivery"
    COMPLETED = "completed", "Completed"


class OrderStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PENDING = "pending", "Pending"
    CONFIRMED = "confirmed", "Confirmed"
    IN_PROGRESS = "in_progress", "In progress"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class OrderPriority(models.TextChoices):
    LOW = "low", "Low"
    MEDIUM = "medium", "Medium"
    HIGH = "high", "High"


class Order(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    title = models.CharField(max_length=255, blank=True)
    organization = models.ForeignKey(
        "core.Organization",
        on_delete=models.PROTECT,
        related_name="orders",
    )
    client = models.ForeignKey(
        "accounts.ClientProfile",
        on_delete=models.PROTECT,
        related_name="orders",
    )
    service = models.ForeignKey("core.Service", on_delete=models.PROTECT, related_name="orders")
    package = models.ForeignKey("core.Package", on_delete=models.PROTECT, related_name="orders")
    package_snapshot_name = models.CharField(max_length=120, blank=True)
    package_snapshot_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    quantity = models.PositiveIntegerField(default=1)
    workflow_stage = models.CharField(
        max_length=32,
        choices=OrderWorkflowStage.choices,
        default=OrderWorkflowStage.SUBMITTED,
        db_index=True,
    )
    requirements = models.TextField(blank=True)
    reference_links = models.TextField(blank=True)
    start_date = models.DateField(null=True, blank=True)
    expected_delivery_date = models.DateField(null=True, blank=True)
    assigned_account_manager = models.ForeignKey(
        "accounts.EmployeeProfile",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="managed_orders",
    )
    priority = models.CharField(max_length=16, choices=OrderPriority.choices, default=OrderPriority.MEDIUM)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    order_status = models.CharField(max_length=32, choices=OrderStatus.choices, default=OrderStatus.PENDING)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="orders_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "order_status"]),
            models.Index(fields=["client", "-created_at"]),
        ]

    def __str__(self) -> str:
        return self.public_id


class OrderStatusHistory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_history")
    from_stage = models.CharField(max_length=32, blank=True)
    to_stage = models.CharField(max_length=32)
    note = models.CharField(max_length=255, blank=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="order_status_changes",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]