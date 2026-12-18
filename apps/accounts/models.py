from __future__ import annotations

import uuid

from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from django.utils import timezone

from apps.accounts.managers import UserManager


class UserRole(models.TextChoices):
    SUPER_ADMIN = "super_admin", "Super Admin"
    STUDIO_MANAGER = "studio_manager", "Studio Manager"
    SALES_EXECUTIVE = "sales_executive", "Sales Executive"
    ACCOUNT_MANAGER = "account_manager", "Account Manager"
    PRODUCER = "producer", "Producer"
    QUALITY_ANALYST = "quality_analyst", "Quality Analyst"
    CLIENT = "client", "Client"


class AccountStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    INACTIVE = "inactive", "Inactive"
    SUSPENDED = "suspended", "Suspended"
    PENDING = "pending", "Pending activation"


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)
    first_name = models.CharField(max_length=150, blank=True)
    last_name = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=32, blank=True)
    profile_image = models.ImageField(upload_to="private/profiles/%Y/%m/", blank=True, null=True)
    role = models.CharField(max_length=32, choices=UserRole.choices, db_index=True)
    account_status = models.CharField(
        max_length=16,
        choices=AccountStatus.choices,
        default=AccountStatus.PENDING,
        db_index=True,
    )
    email_verified = models.BooleanField(default=False)
    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=timezone.now)
    last_login = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: list[str] = ["first_name", "last_name"]

    class Meta:
        indexes = [
            models.Index(fields=["role", "account_status"]),
        ]

    def __str__(self) -> str:
        return self.email

    def get_full_name(self) -> str:
        name = f"{self.first_name} {self.last_name}".strip()
        return name or self.email

    def get_short_name(self) -> str:
        return (self.first_name or "").strip() or self.email

    @property
    def display_name(self) -> str:
        return self.get_full_name()

    def normalize_email_save(self):
        self.email = User.objects.normalize_email(self.email)


class AdministratorProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="administrator_profile")
    organization = models.ForeignKey(
        "core.Organization",
        on_delete=models.PROTECT,
        related_name="administrators",
    )
    department = models.CharField(max_length=120, blank=True)
    administrator_role = models.CharField(max_length=64, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"Admin profile: {self.user.email}"


class EmployeeProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="employee_profile")
    organization = models.ForeignKey(
        "core.Organization",
        on_delete=models.PROTECT,
        related_name="employees",
    )
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    department = models.CharField(max_length=120, blank=True)
    designation = models.CharField(max_length=120, blank=True)
    employment_type = models.CharField(max_length=64, blank=True)
    reporting_manager = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="direct_reports",
    )
    joining_date = models.DateField(null=True, blank=True)
    work_location = models.CharField(max_length=120, blank=True)
    skills = models.TextField(blank=True)
    availability = models.CharField(max_length=120, blank=True)
    employment_status = models.CharField(max_length=32, default=AccountStatus.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return self.public_id


class ClientProfile(models.Model):
    class ClientType(models.TextChoices):
        BUSINESS = "business", "Business"
        AGENCY = "agency", "Agency"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="client_profile")
    organization = models.ForeignKey(
        "core.Organization",
        on_delete=models.PROTECT,
        related_name="clients",
    )
    public_id = models.CharField(max_length=32, unique=True, db_index=True)
    company_name = models.CharField(max_length=255)
    industry = models.CharField(max_length=120, blank=True)
    website = models.URLField(blank=True)
    company_size = models.CharField(max_length=32, blank=True)
    designation = models.CharField(max_length=120, blank=True)
    whatsapp = models.CharField(max_length=32, blank=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=120, blank=True)
    state = models.CharField(max_length=120, blank=True)
    country = models.CharField(max_length=120, blank=True, default="India")
    postal_code = models.CharField(max_length=20, blank=True)
    billing_address = models.TextField(blank=True)
    gst_number = models.CharField(max_length=32, blank=True)
    client_type = models.CharField(max_length=16, choices=ClientType.choices, default=ClientType.BUSINESS)
    assigned_account_manager = models.ForeignKey(
        EmployeeProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="managed_clients",
    )
    account_status = models.CharField(max_length=32, default=AccountStatus.ACTIVE)
    joining_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return self.public_id


class OTPPurpose(models.TextChoices):
    LOGIN = "login", "Login"
    PASSWORD_RESET = "password_reset", "Password reset"
    INVITE = "invite", "Account invitation"


class AccountInvitation(models.Model):
    class Purpose(models.TextChoices):
        ADMIN = "admin", "Administrator"
        EMPLOYEE = "employee", "Employee"
        CLIENT = "client", "Client"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="invitations")
    token = models.CharField(max_length=64, unique=True, db_index=True)
    purpose = models.CharField(max_length=16, choices=Purpose.choices)
    expires_at = models.DateTimeField(db_index=True)
    consumed_at = models.DateTimeField(null=True, blank=True)
    invited_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invitations_sent",
    )
    created_at = models.DateTimeField(auto_now_add=True)


class PasswordResetGrant(models.Model):
    """Short-lived authorization to set a new password after recovery OTP verification."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="password_reset_grants")
    session_key = models.CharField(max_length=40, db_index=True)
    expires_at = models.DateTimeField(db_index=True)
    consumed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["user", "consumed_at"]),
        ]


class OTPChallenge(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(db_index=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name="otp_challenges")
    purpose = models.CharField(max_length=32, choices=OTPPurpose.choices)
    otp_digest = models.CharField(max_length=128)
    expires_at = models.DateTimeField(db_index=True)
    attempt_count = models.PositiveSmallIntegerField(default=0)
    session_key = models.CharField(max_length=40, blank=True, db_index=True)
    last_sent_at = models.DateTimeField(default=timezone.now)
    consumed_at = models.DateTimeField(null=True, blank=True)
    invalidated_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["email", "purpose", "consumed_at"]),
            models.Index(fields=["session_key", "purpose", "consumed_at"]),
        ]