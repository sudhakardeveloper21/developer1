"""Shared E2E fixtures (isolated test DB only)."""

from __future__ import annotations

from django.contrib.auth import get_user_model

from apps.accounts.models import (
    AccountStatus,
    AdministratorProfile,
    ClientProfile,
    EmployeeProfile,
    UserRole,
)
from apps.core.models import Organization, Package, Service

User = get_user_model()

E2E_PASSWORD = "E2E-Accept-Password-1!"


def seed_e2e_org():
    org, _ = Organization.objects.get_or_create(name="E2E Acceptance Org", defaults={"status": "active"})
    admin, created = User.objects.get_or_create(
        email="e2e-admin@test.invalid",
        defaults={
            "role": UserRole.SUPER_ADMIN,
            "account_status": AccountStatus.ACTIVE,
            "is_staff": True,
            "is_superuser": True,
            "first_name": "E2E",
            "last_name": "Admin",
        },
    )
    if created:
        admin.set_password(E2E_PASSWORD)
        admin.save()
    AdministratorProfile.objects.get_or_create(user=admin, defaults={"organization": org, "department": "Ops"})
    svc, _ = Service.objects.get_or_create(
        slug="e2e-service",
        defaults={"name": "E2E Service", "status": "active"},
    )
    pkg, _ = Package.objects.get_or_create(
        service=svc,
        slug="e2e-package",
        defaults={"name": "E2E Package", "base_price": "500.00", "status": "active"},
    )
    return org, admin, svc, pkg


def create_e2e_client(org, admin, email: str = "e2e-client@test.invalid"):
    from unittest.mock import patch

    from apps.crm.services import create_client

    with patch("apps.crm.services.send_invitation_email", return_value=True):
        user = create_client(
            actor=admin,
            first_name="E2E",
            last_name="Client",
            email=email,
            phone="",
            company_name="E2E Co",
        )
    user.account_status = AccountStatus.ACTIVE
    user.is_active = True
    user.set_password(E2E_PASSWORD)
    user.save()
    return ClientProfile.objects.get(user=user)


def create_e2e_employee(org, role: str, email: str):
    user = User.objects.create_user(
        email=email,
        password=E2E_PASSWORD,
        role=role,
        account_status=AccountStatus.ACTIVE,
        first_name="E2E",
        last_name="Staff",
    )
    return EmployeeProfile.objects.create(
        user=user,
        organization=org,
        public_id=f"EMP-{email.split('@')[0][:8]}",
        department="Production",
    )


def playwright_login(page, base_url: str, email: str, password: str = E2E_PASSWORD):
    page.goto(f"{base_url}/login/")
    page.locator('form[action*="login"]').first.locator('input[name="email"]').fill(email)
    page.locator('form[action*="login"]').first.locator('input[name="password"]').fill(password)
    page.locator('form[action*="login"]').first.locator('button[type="submit"]').click()