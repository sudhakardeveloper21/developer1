from __future__ import annotations

import uuid

from decimal import Decimal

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
    publication_status = models.CharField(max_length=16, default="published")
    homepage_visible = models.BooleanField(default=True)
    image = models.ImageField(upload_to="catalog/services/", blank=True)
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
    promotional_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    compare_at_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("18.00"))
    status = models.CharField(max_length=32, default="active")
    publication_status = models.CharField(max_length=16, default="draft")
    short_description = models.CharField(max_length=255, blank=True)
    billing_type = models.CharField(max_length=16, default="one_time")
    billing_interval = models.CharField(max_length=16, blank=True)
    subscription_months = models.PositiveSmallIntegerField(default=0)
    turnaround_days = models.PositiveSmallIntegerField(default=0)
    revisions_included = models.PositiveSmallIntegerField(default=0)
    ai_credit_budget = models.PositiveIntegerField(default=0)
    task_allowance = models.PositiveIntegerField(default=0)
    order_allowance = models.PositiveIntegerField(default=0)
    badge = models.CharField(max_length=64, blank=True)
    featured = models.BooleanField(default=False)
    homepage_visible = models.BooleanField(default=False)
    cta_text = models.CharField(max_length=64, default="Choose package")
    terms = models.TextField(blank=True)
    pricing_note = models.CharField(max_length=255, blank=True)
    image = models.ImageField(upload_to="catalog/packages/", blank=True)
    is_bundle = models.BooleanField(default=False)
    sort_order = models.PositiveSmallIntegerField(default=0)
    archived_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("service", "slug")]
        ordering = ["sort_order", "name"]

    def __str__(self) -> str:
        return self.name

    @property
    def current_price(self):
        if self.promotional_price is not None and self.promotional_price > 0:
            return self.promotional_price
        return self.base_price


class PackageDeliverable(models.Model):
    package = models.ForeignKey(Package, on_delete=models.CASCADE, related_name="deliverable_lines")
    text = models.CharField(max_length=255)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]


class BundleComponent(models.Model):
    bundle = models.ForeignKey(Package, on_delete=models.CASCADE, related_name="components")
    component = models.ForeignKey(Package, on_delete=models.PROTECT, related_name="included_in_bundles")
    quantity_label = models.CharField(max_length=120, blank=True)

    class Meta:
        unique_together = [("bundle", "component")]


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
    FAILED = "failed", "Failed"
    REFUNDED = "refunded", "Refunded"
    CANCELLED = "cancelled", "Cancelled"
    PARTIAL = "partial", "Partially Paid"
    PAID = "paid", "Paid"
    OVERDUE = "overdue", "Overdue"
    WAIVED = "waived", "Waived"


class PaymentRecord(models.Model):
    """Manual payment records only — no payment gateway simulation."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="payments")
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="payments",
        null=True,
        blank=True,
    )
    subscription = models.ForeignKey(
        "core.Subscription",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="payments",
    )
    client = models.ForeignKey("accounts.ClientProfile", on_delete=models.PROTECT, related_name="payments")
    base_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    gst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    amount_received = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    proof_file = models.FileField(upload_to="private/payments/%Y/%m/", blank=True)
    is_demo = models.BooleanField(default=False)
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
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contracts",
    )
    title = models.CharField(max_length=255)
    category = models.CharField(max_length=64, blank=True)
    version = models.PositiveSmallIntegerField(default=1)
    document_status = models.CharField(max_length=32, blank=True)
    document_file = models.FileField(upload_to="private/contracts/%Y/%m/", blank=True)
    acknowledged_at = models.DateTimeField(null=True, blank=True)
    acknowledged_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contract_acknowledgements",
    )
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


class Subscription(models.Model):
    """Demo and future recurring creative packs. Not a live billing integration."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="subscriptions")
    client = models.ForeignKey("accounts.ClientProfile", on_delete=models.PROTECT, related_name="subscriptions")
    package = models.ForeignKey(Package, on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(max_length=32, default="active")
    start_date = models.DateField(null=True, blank=True)
    period_start = models.DateField(null=True, blank=True)
    period_end = models.DateField(null=True, blank=True)
    renewal_date = models.DateField(null=True, blank=True)
    monthly_pieces = models.PositiveSmallIntegerField(default=0)
    calendar_status = models.CharField(max_length=32, default="draft")
    calendar_notes = models.TextField(blank=True)
    pricing_note = models.CharField(max_length=255, blank=True)
    is_demo = models.BooleanField(default=True)
    agreed_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    gst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    billing_interval = models.CharField(max_length=32, blank=True)
    package_snapshot_name = models.CharField(max_length=120, blank=True)
    deliverables_snapshot = models.JSONField(default=list, blank=True)
    task_allowance = models.PositiveIntegerField(default=0)
    order_allowance = models.PositiveIntegerField(default=0)
    payment_status = models.CharField(max_length=32, default="pending")
    account_manager = models.ForeignKey(
        "accounts.EmployeeProfile",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="managed_subscriptions",
    )
    created_at = models.DateTimeField(auto_now_add=True)


class SubscriptionApplication(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        UNDER_REVIEW = "under_review", "Under Review"
        CONTACTED = "contacted", "Contacted"
        APPROVED = "approved", "Approved"
        ACTIVATION_SENT = "activation_sent", "Activation Sent"
        ACTIVATED = "activated", "Activated"
        REJECTED = "rejected", "Rejected"
        ON_HOLD = "on_hold", "On Hold"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="subscription_applications")
    lead = models.ForeignKey(Lead, on_delete=models.SET_NULL, null=True, blank=True, related_name="subscription_applications")
    full_name = models.CharField(max_length=255)
    business_name = models.CharField(max_length=255, blank=True)
    email = models.EmailField(db_index=True)
    whatsapp = models.CharField(max_length=32, blank=True)
    industry = models.CharField(max_length=120, blank=True)
    website = models.URLField(blank=True)
    service = models.ForeignKey(Service, on_delete=models.PROTECT, related_name="subscription_applications")
    package = models.ForeignKey(Package, on_delete=models.PROTECT, related_name="subscription_applications")
    price_snapshot = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    gst_snapshot = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    requirements = models.TextField(blank=True)
    consent_at = models.DateTimeField(null=True, blank=True)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_subscription_applications",
    )
    admin_notes = models.TextField(blank=True)
    status = models.CharField(max_length=32, choices=Status.choices, default=Status.NEW, db_index=True)
    client = models.ForeignKey(
        "accounts.ClientProfile",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="subscription_applications",
    )
    subscription = models.ForeignKey(
        Subscription,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="applications",
    )
    confirmation_email_status = models.CharField(max_length=32, default="pending")
    confirmation_email_error = models.CharField(max_length=255, blank=True)
    activated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]