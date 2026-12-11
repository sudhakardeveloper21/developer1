"""Model tests (require pre-created PostgreSQL test database + --keepdb)."""

from decimal import Decimal

from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.accounts.models import ClientProfile, EmployeeProfile, User, UserRole
from apps.core.models import Organization, Package, Service


class UserModelTests(TestCase):
    def test_password_hashed_and_duplicate_email_blocked(self):
        User.objects.create_user(
            email="model-test@example.invalid",
            password="Secure-Test-123!",
            first_name="A",
            last_name="B",
            role=UserRole.CLIENT,
        )
        user = User.objects.get(email="model-test@example.invalid")
        self.assertTrue(user.check_password("Secure-Test-123!"))
        self.assertNotEqual(user.password, "Secure-Test-123!")

        with self.assertRaises(IntegrityError):
            User.objects.create_user(
                email="model-test@example.invalid",
                password="other",
                first_name="C",
                last_name="D",
                role=UserRole.CLIENT,
            )


class RelationshipTests(TestCase):
    def test_org_profiles_and_rollback_pattern(self):
        org = Organization.objects.create(name="Test Org Models", status="active")
        svc = Service.objects.create(slug="test-svc", name="Test")
        Package.objects.create(service=svc, slug="test-pkg", name="Pkg", base_price=Decimal("1.00"))

        emp_user = User.objects.create_user(
            email="emp-model@example.invalid",
            password="Secure-Test-123!",
            first_name="E",
            last_name="M",
            role=UserRole.PRODUCER,
        )
        emp = EmployeeProfile.objects.create(
            user=emp_user,
            organization=org,
            public_id="UNX-EMP-MODEL",
        )
        cli_user = User.objects.create_user(
            email="client-model@example.invalid",
            password="Secure-Test-123!",
            first_name="C",
            last_name="L",
            role=UserRole.CLIENT,
        )
        client = ClientProfile.objects.create(
            user=cli_user,
            organization=org,
            public_id="CLT-MODEL",
            company_name="Co",
            assigned_account_manager=emp,
        )
        self.assertEqual(client.assigned_account_manager_id, emp.id)
        self.assertEqual(emp.organization_id, org.id)