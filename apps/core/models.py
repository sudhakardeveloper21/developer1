from __future__ import annotations

import uuid

from django.conf import settings
from django.db import models, transaction


class Organization(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, unique=True)
    status = models.CharField(max_length=32, default="active", db_index=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=32, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return self.name


class Service(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(unique=True, max_length=80)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=32, default="active")
    sort_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sort_order", "name"]

    def __str__(self) -> str:
        return self.name


class Package(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    service = models.ForeignKey(Service, on_delete=models.PROTECT, related_name="packages")
    slug = models.SlugField(max_length=80)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    base_price = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=32, default="active")
    sort_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("service", "slug")]
        ordering = ["sort_order", "name"]

    def __str__(self) -> str:
        return self.name


class SequenceCounter(models.Model):
    name = models.CharField(max_length=64, unique=True)
    value = models.PositiveIntegerField(default=0)

    def __str__(self) -> str:
        return f"{self.name}={self.value}"

    @classmethod
    def next_value(cls, name: str) -> int:
        with transaction.atomic():
            counter, _ = cls.objects.select_for_update().get_or_create(name=name)
            counter.value += 1
            counter.save(update_fields=["value"])
            return counter.value


class ActivityEvent(models.TextChoices):
    LOGIN = "login", "Login"
    LOGOUT = "logout", "Logout"
    ACCOUNT_CREATED = "account_created", "Account created"
    PASSWORD_RESET = "password_reset", "Password reset"
    CLIENT_CREATED = "client_created", "Client created"
    CLIENT_UPDATED = "client_updated", "Client updated"
    EMPLOYEE_CREATED = "employee_created", "Employee created"
    EMPLOYEE_UPDATED = "employee_updated", "Employee updated"
    ADMINISTRATOR_CREATED = "administrator_created", "Administrator created"
    TASK_CREATED = "task_created", "Task created"
    ORDER_CREATED = "order_created", "Order created"
    ORDER_UPDATED = "order_updated", "Order updated"
    TASK_UPDATED = "task_updated", "Task updated"
    USER_STATUS_CHANGED = "user_status_changed", "User status changed"
    LEAD_CREATED = "lead_created", "Lead created"
    PAYMENT_RECORDED = "payment_recorded", "Payment recorded"
    LEAD_UPDATED = "lead_updated", "Lead updated"
    CONTRACT_UPDATED = "contract_updated", "Contract updated"
    SERVICE_UPDATED = "service_updated", "Service updated"
    PACKAGE_UPDATED = "package_updated", "Package updated"
    FILE_UPLOADED = "file_uploaded", "File uploaded"
    FILE_REMOVED = "file_removed", "File removed"
    ROLE_CHANGED = "role_changed", "Role changed"


class ActivityLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        Organization,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_logs",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_logs",
    )
    event = models.CharField(max_length=64, choices=ActivityEvent.choices, db_index=True)
    message = models.CharField(max_length=255, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class Attachment(models.Model):
    class Category(models.TextChoices):
        IMAGE = "image", "Image"
        DOCUMENT = "document", "Document"
        VIDEO = "video", "Video"

    class Purpose(models.TextChoices):
        PROFILE = "profile", "Profile image"
        CLIENT_REQUIREMENT = "client_requirement", "Client requirement"
        ORDER = "order", "Order attachment"
        TASK = "task", "Task attachment"
        PRODUCTION = "production", "Production file"
        REVIEW = "review", "Review file"
        DELIVERABLE = "deliverable", "Final deliverable"
        CONTRACT = "contract", "Contract document"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="attachments",
        null=True,
        blank=True,
    )
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )
    task = models.ForeignKey(
        "tasks.Task",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )
    purpose = models.CharField(max_length=32, choices=Purpose.choices, default=Purpose.TASK)
    category = models.CharField(max_length=16, choices=Category.choices, default=Category.DOCUMENT)
    client_visible = models.BooleanField(default=False)
    owner_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="profile_attachments",
    )
    contract = models.ForeignKey(
        "core.Contract",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )
    original_filename = models.CharField(max_length=255)
    stored_file = models.FileField(upload_to="private/%Y/%m/")
    file_size = models.PositiveBigIntegerField()
    content_type = models.CharField(max_length=128, blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="uploads",
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["task", "uploaded_at"]),
            models.Index(fields=["order", "uploaded_at"]),
        ]


class LeadStatus(models.TextChoices):
    NEW = "new", "New"
    CONTACTED = "contacted", "Contacted"
    QUALIFIED = "qualified", "Qualified"
    CONVERTED = "converted", "Converted"
    LOST = "lost", "Lost"


class Lead(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="leads")
    name = models.CharField(max_length=255)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=32, blank=True)
    company = models.CharField(max_length=255, blank=True)
    source = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=32, choices=LeadStatus.choices, default=LeadStatus.NEW, db_index=True)
    notes = models.TextField(blank=True)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_leads",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="leads_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class PaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    RECORDED = "recorded", "Recorded"
    CANCELLED = "cancelled", "Cancelled"


class PaymentRecord(models.Model):
    """Manual payment records only — no payment gateway simulation."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="payments")
    order = models.ForeignKey("orders.Order", on_delete=models.PROTECT, related_name="payments")
    client = models.ForeignKey("accounts.ClientProfile", on_delete=models.PROTECT, related_name="payments")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=16, choices=PaymentStatus.choices, default=PaymentStatus.PENDING)
    method = models.CharField(max_length=64, blank=True)
    reference = models.CharField(max_length=120, blank=True)
    due_date = models.DateField(null=True, blank=True)
    recorded_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="payments_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class ContractStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    ACTIVE = "active", "Active"
    EXPIRED = "expired", "Expired"
    TERMINATED = "terminated", "Terminated"


class Contract(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="contracts")
    client = models.ForeignKey("accounts.ClientProfile", on_delete=models.PROTECT, related_name="contracts")
    title = models.CharField(max_length=255)
    value = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(max_length=32, choices=ContractStatus.choices, default=ContractStatus.DRAFT)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="contracts_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class NotificationType(models.TextChoices):
    INVITATION = "invitation", "Invitation"
    ACCOUNT = "account", "Account"
    ORDER = "order", "Order"
    TASK = "task", "Task"
    PAYMENT = "payment", "Payment"
    DELIVERABLE = "deliverable", "Deliverable"
    SYSTEM = "system", "System"


class EmailDeliveryState(models.TextChoices):
    SKIPPED = "skipped", "Skipped"
    QUEUED = "queued", "Queued"
    ACCEPTED = "accepted", "SMTP accepted"
    FAILED = "failed", "Failed"


class InAppNotification(models.Model):
    class Workspace(models.TextChoices):
        ADMIN = "admin", "Admin"
        EMPLOYEE = "employee", "Employee"
        CLIENT = "client", "Client"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="notifications")
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="in_app_notifications",
    )
    workspace = models.CharField(max_length=16, choices=Workspace.choices, default=Workspace.ADMIN)
    notification_type = models.CharField(max_length=32, choices=NotificationType.choices, default=NotificationType.SYSTEM)
    title = models.CharField(max_length=255)
    message = models.TextField(blank=True)
    action_url = models.CharField(max_length=512, blank=True)
    related_public_id = models.CharField(max_length=64, blank=True, db_index=True)
    dedupe_key = models.CharField(max_length=128, blank=True, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)
    email_status = models.CharField(
        max_length=16,
        choices=EmailDeliveryState.choices,
        default=EmailDeliveryState.SKIPPED,
    )
    email_error = models.CharField(max_length=255, blank=True)
    email_sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["recipient", "dedupe_key"],
                condition=~models.Q(dedupe_key=""),
                name="uniq_notification_dedupe_per_recipient",
            )
        ]