from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, ClientProfile, UserRole
from apps.core.models import Organization, Package, Service
from tests.base import SafePostgresTestCase

User = get_user_model()


class ReportsAndPackagesTests(SafePostgresTestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="Report Org", status="active")
        self.admin = User.objects.create_user(
            email="report-admin@test.invalid",
            password="Report-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org)
        self.client_user = User.objects.create_user(
            email="report-client@test.invalid",
            password="Report-1!",
            role=UserRole.CLIENT,
            account_status=AccountStatus.ACTIVE,
        )
        ClientProfile.objects.create(user=self.client_user, organization=self.org, public_id="CLT-REP-1", company_name="Report Client")
        self.other = User.objects.create_user(
            email="report-other@test.invalid",
            password="Report-1!",
            role=UserRole.CLIENT,
            account_status=AccountStatus.ACTIVE,
        )
        ClientProfile.objects.create(user=self.other, organization=self.org, public_id="CLT-REP-2", company_name="Other Report Client")
        service = Service.objects.create(slug="report-service", name="Report Service", status="active")
        self.package = Package.objects.create(
            service=service,
            slug="report-pack",
            name="Report Pack",
            description="Pack",
            base_price=Decimal("1000"),
            status="active",
            publication_status="published",
            homepage_visible=True,
        )

    def test_client_report_download_is_scoped(self):
        browser = Client()
        browser.force_login(self.client_user)
        page = browser.get(reverse("client_portal:reports"))
        self.assertEqual(page.status_code, 200)
        self.assertContains(page, "Report Client")
        self.assertNotContains(page, "Other Report Client")
        csv_response = browser.get(reverse("client_portal:reports"), {"kind": "payments", "download": "csv"})
        self.assertEqual(csv_response.status_code, 200)
        self.assertIn(b"Content Club", csv_response.content)
        pdf_response = browser.get(reverse("client_portal:reports"), {"kind": "tasks", "download": "pdf"})
        self.assertEqual(pdf_response.status_code, 200)
        self.assertTrue(pdf_response.content.startswith(b"%PDF"))

    def test_duplicate_package_is_unpublished(self):
        browser = Client()
        browser.force_login(self.admin)
        response = browser.post(reverse("admin_portal:action_duplicate_package", args=[self.package.slug]))
        self.assertEqual(response.status_code, 302)
        copy = Package.objects.get(slug="report-pack-copy")
        self.assertEqual(copy.publication_status, "draft")
        self.assertFalse(copy.homepage_visible)
        self.package.refresh_from_db()
        self.assertEqual(self.package.base_price, Decimal("1000"))
