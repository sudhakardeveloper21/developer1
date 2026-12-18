from __future__ import annotations

import uuid

from django.conf import settings
from django.db import models


class OrderLifecycle(models.TextChoices):
    """Documented commercial lifecycle. Legacy workflow_stage values are left unchanged."""

    REQUESTED = "requested", "Requested"
    APPROVED_FOR_WORK = "approved_for_work", "Approved for work"
    PAID = "paid", "Paid"
    BRIEF_COMPLETE = "brief_complete", "Brief complete"
    BRIEF_CHECKED = "brief_checked", "Brief checked"
    QUEUED = "queued", "Queued"
    IN_PRODUCTION = "in_production", "In production"
    QA = "qa", "Quality check"
    DELIVERED = "delivered", "Delivered"
    APPROVED = "approved", "Approved"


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
    lifecycle_stage = models.CharField(
        max_length=32,
        choices=OrderLifecycle.choices,
        blank=True,
        default="",
        db_index=True,
    )
    gst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    revisions_allowed = models.PositiveSmallIntegerField(default=0)
    revisions_used = models.PositiveSmallIntegerField(default=0)
    turnaround_snapshot = models.PositiveSmallIntegerField(default=0)
    credit_budget_snapshot = models.PositiveIntegerField(default=0)
    deliverables_snapshot = models.JSONField(default=list, blank=True)
    brief_submitted_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    auto_approve_on = models.DateField(null=True, blank=True)
    upsell_follow_up_on = models.DateField(null=True, blank=True)
    assigned_producer = models.ForeignKey(
        "accounts.EmployeeProfile",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="produced_orders",
    )
    credit_alert = models.BooleanField(default=False)
    is_demo = models.BooleanField(default=False)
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


class TimeLog(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="time_logs")
    employee = models.ForeignKey("accounts.EmployeeProfile", on_delete=models.PROTECT, related_name="time_logs")
    minutes = models.PositiveIntegerField()
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class CreditLog(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="credit_logs")
    employee = models.ForeignKey(
        "accounts.EmployeeProfile",
        on_delete=models.SET_NULL,
        null=True,
        related_name="credit_logs",
    )
    credits = models.PositiveIntegerField()
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class RevisionRequest(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="revision_requests")
    deliverable = models.ForeignKey(
        "orders.Deliverable",
        on_delete=models.CASCADE,
        related_name="revisions",
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="revision_requests",
    )
    feedback = models.TextField()
    extra_purchase_requested = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class Deliverable(models.Model):
    class Release(models.TextChoices):
        DRAFT = "draft", "Draft"
        QA = "qa", "In QA"
        RELEASED = "released", "Released"
        REVISION = "revision_requested", "Revision requested"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="deliverables")
    title = models.CharField(max_length=255)
    version = models.PositiveSmallIntegerField(default=1)
    release_status = models.CharField(max_length=32, choices=Release.choices, default=Release.DRAFT)
    stored_file = models.FileField(upload_to="private/deliverables/%Y/%m/")
    client_visible = models.BooleanField(default=False)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="deliverables_uploaded",
    )
    created_at = models.DateTimeField(auto_now_add=True)
