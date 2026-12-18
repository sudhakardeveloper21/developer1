from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from apps.accounts.models import (
    AccountStatus,
    AdministratorProfile,
    ClientProfile,
    EmployeeProfile,
    UserRole,
)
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

    def test_authenticated_workspace_dashboards_render(self):
        self.admin.first_name = "Isha"
        self.admin.last_name = "Patel"
        self.admin.save(update_fields=["first_name", "last_name"])
        self.assertEqual(self.admin.get_full_name(), "Isha Patel")
        self.assertEqual(self.admin.get_short_name(), "Isha")

        employee = User.objects.create_user(
            email="dash-employee@test.invalid",
            password="Dash-1!",
            first_name="Meera",
            last_name="Nair",
            role=UserRole.PRODUCER,
            account_status=AccountStatus.ACTIVE,
        )
        EmployeeProfile.objects.create(
            user=employee,
            organization=self.org,
            public_id="EMP-DASH-1",
        )
        client_user = User.objects.create_user(
            email="dash-client@test.invalid",
            password="Dash-1!",
            first_name="Asha",
            last_name="Rao",
            role=UserRole.CLIENT,
            account_status=AccountStatus.ACTIVE,
        )
        ClientProfile.objects.create(
            user=client_user,
            organization=self.org,
            public_id="CLT-DASH-1",
            company_name="Coastal Bakes",
        )

        http = Client()
        http.force_login(self.admin)
        admin_page = http.get(reverse("admin_portal:dashboard"))
        self.assertEqual(admin_page.status_code, 200)
        self.assertContains(admin_page, "Isha Patel")

        http.force_login(employee)
        employee_page = http.get(reverse("employee_portal:dashboard"))
        self.assertEqual(employee_page.status_code, 200)
        self.assertContains(employee_page, "Meera Nair")

        http.force_login(client_user)
        client_page = http.get(reverse("client_portal:dashboard"))
        self.assertEqual(client_page.status_code, 200)
        self.assertContains(client_page, "Coastal Bakes")
        self.assertContains(client_page, "My orders")