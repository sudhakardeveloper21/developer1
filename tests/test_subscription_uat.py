from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client, override_settings
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, UserRole
from apps.core.models import Organization, Package, Service, SubscriptionApplication
from apps.crm.subscription_approval import approve_application
from tests.base import SafePostgresTestCase

User = get_user_model()


class SubscriptionUatTests(SafePostgresTestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="UAT Org", status="active")
        self.admin = User.objects.create_user(
            email="uat-admin@test.invalid",
            password="Uat-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org)
        service = Service.objects.create(slug="uat-shoots", name="Shoots", status="active")
        self.package = Package.objects.create(
            service=service,
            slug="uat-spark",
            name="UAT Spark",
            description="UAT",
            base_price=Decimal("12999"),
            status="active",
        )

    def test_request_creates_application_without_client_account(self):
        response = self.client.post(
            reverse("storefront:home"),
            {
                "name": "UAT Buyer",
                "email": "uat-buyer@example.com",
                "phone": "9888888888",
                "company": "UAT Co",
                "industry": "Bakery",
                "package_key": "brand_shoot|uat-spark|UAT Spark|ignored",
                "message": "Need a shoot",
                "consent": "on",
            },
        )
        self.assertEqual(response.status_code, 302)
        application = SubscriptionApplication.objects.get(email="uat-buyer@example.com")
        self.assertEqual(application.price_snapshot, Decimal("12999.00"))
        self.assertFalse(User.objects.filter(email="uat-buyer@example.com").exists())
        self.assertEqual(application.confirmation_email_status, "skipped_demo")

    def test_duplicate_request_is_rejected(self):
        payload = {
            "name": "UAT Buyer",
            "email": "dup@example.com",
            "company": "UAT Co",
            "package_key": "brand_shoot|uat-spark|UAT Spark|ignored",
            "consent": "on",
        }
        self.client.post(reverse("storefront:home"), payload)
        response = self.client.post(reverse("storefront:home"), payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(SubscriptionApplication.objects.filter(email="dup@example.com").count(), 1)

    def test_approval_creates_pending_client_without_payment(self):
        application = SubscriptionApplication.objects.create(
            public_id="APP-UAT-1",
            organization=self.org,
            full_name="New Client",
            business_name="New Co",
            email="new-client@example.com",
            service=self.package.service,
            package=self.package,
            price_snapshot=Decimal("12999"),
            gst_snapshot=Decimal("2339.82"),
            status=SubscriptionApplication.Status.NEW,
        )
        result = approve_application(application=application, actor=self.admin)
        user = result["user"]
        self.assertFalse(user.is_active)
        self.assertFalse(user.has_usable_password())
        application.refresh_from_db()
        self.assertEqual(application.subscription.payment_status, "pending")
        self.assertIsNotNone(result["invitation"])

    def test_employee_email_cannot_be_converted(self):
        User.objects.create_user(
            email="staff@example.com",
            password="Uat-1!",
            role=UserRole.PRODUCER,
            account_status=AccountStatus.ACTIVE,
        )
        application = SubscriptionApplication.objects.create(
            public_id="APP-UAT-2",
            organization=self.org,
            full_name="Staff",
            business_name="Staff Co",
            email="staff@example.com",
            service=self.package.service,
            package=self.package,
            price_snapshot=Decimal("12999"),
        )
        with self.assertRaises(ValueError):
            approve_application(application=application, actor=self.admin)
