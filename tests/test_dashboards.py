from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, UserRole
from apps.core.dashboard_stats import admin_dashboard_kpis, client_dashboard_extra, employee_dashboard_extra
from apps.core.models import Organization
from tests.base import SafePostgresTestCase

User = get_user_model()


class DashboardTests(SafePostgresTestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="Dash Org", status="active")
        self.admin = User.objects.create_user(
            email="dash@test.invalid",
            password="Dash-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org)

    def test_admin_kpis_numeric(self):
        kpis = admin_dashboard_kpis(self.admin)
        self.assertIn("order_value", kpis)
        self.assertIn("recorded_payments", kpis)
        self.assertIsInstance(kpis["total_clients"], int)

    def test_admin_dashboard_renders(self):
        client = Client()
        client.force_login(self.admin)
        response = client.get(reverse("admin_portal:dashboard"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Order value")

    def test_employee_extra_empty_safe(self):
        data = employee_dashboard_extra(self.admin)
        self.assertIn("my_tasks", data)

    def test_client_extra_empty_safe(self):
        data = client_dashboard_extra(self.admin)
        self.assertIn("orders", data)