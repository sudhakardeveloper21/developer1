from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, ClientProfile, UserRole
from apps.core.models import Organization, Package, Service
from apps.crm.services import create_client, create_order
from apps.orders.models import OrderWorkflowStage
from apps.crm import lifecycle
from tests.base import SafePostgresTestCase

User = get_user_model()


class CrmSecurityTests(SafePostgresTestCase):
    def setUp(self):
        self.org_a = Organization.objects.create(name="Sec Org A", status="active")
        self.org_b = Organization.objects.create(name="Sec Org B", status="active")
        self.admin_a = User.objects.create_user(
            email="sec-a@test.invalid",
            password="Sec-A-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin_a, organization=self.org_a)
        self.admin_b = User.objects.create_user(
            email="sec-b@test.invalid",
            password="Sec-B-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin_b, organization=self.org_b)
        self.service = Service.objects.create(slug="sec-svc", name="S", status="active")
        self.package = Package.objects.create(service=self.service, slug="sec-pkg", name="P", base_price="100", status="active")

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_cross_org_order_detail_denied(self, _mock):
        with patch("apps.crm.services.send_invitation_email", return_value=True):
            cu = create_client(
                actor=self.admin_a,
                first_name="C",
                last_name="A",
                email="c-a@test.invalid",
                phone="",
                company_name="CoA",
            )
        order = create_order(
            actor=self.admin_a,
            client_public_id=cu.client_profile.public_id,
            service_slug=self.service.slug,
            package_slug=self.package.slug,
        )
        client = Client()
        client.force_login(self.admin_b)
        response = client.get(reverse("admin_portal:order_detail", args=[order.public_id]))
        self.assertEqual(response.status_code, 302)

    def test_csrf_on_create_task(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.admin_a)
        response = client.post(reverse("admin_portal:action_create_task"), {"title": "x"})
        self.assertEqual(response.status_code, 403)

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_client_cannot_see_other_client_order(self, _mock):
        with patch("apps.crm.services.send_invitation_email", return_value=True):
            c1 = create_client(actor=self.admin_a, first_name="A", last_name="1", email="cl1@test.invalid", phone="", company_name="C1")
            u2 = create_client(actor=self.admin_a, first_name="B", last_name="2", email="cl2@test.invalid", phone="", company_name="C2")
        o1 = create_order(actor=self.admin_a, client_public_id=c1.client_profile.public_id, service_slug=self.service.slug, package_slug=self.package.slug)
        u2.account_status = AccountStatus.ACTIVE
        u2.is_active = True
        u2.set_password("Client-2-!")
        u2.save()
        http = Client()
        http.login(email="cl2@test.invalid", password="Client-2-!")
        response = http.get(reverse("client_portal:order_detail", args=[o1.public_id]))
        self.assertEqual(response.status_code, 302)