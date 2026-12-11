from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, ClientProfile, EmployeeProfile, UserRole
from apps.core.models import Lead, Organization, Package, PaymentRecord, Service
from apps.crm import lifecycle
from apps.crm.services import create_client, create_order
from apps.orders.models import Order, OrderWorkflowStage
from apps.tasks.models import Task
from tests.base import SafePostgresTestCase

User = get_user_model()


class CrmCompletionTests(SafePostgresTestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="CRM Complete Org", status="active")
        self.admin = User.objects.create_user(
            email="crm-complete@test.invalid",
            password="Crm-Complete-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_staff=True,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org, department="Ops")
        self.service = Service.objects.create(slug="svc-cc", name="Svc", status="active")
        self.package = Package.objects.create(service=self.service, slug="pkg-cc", name="Pkg", base_price="1000.00", status="active")
        self.http = Client()
        self.http.force_login(self.admin)

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_lead_and_order_workflow(self, _mock):
        lead = lifecycle.create_lead(actor=self.admin, name="A Lead", company="Co", email="lead@test.invalid")
        self.assertTrue(Lead.objects.filter(public_id=lead.public_id).exists())
        client_user = create_client(
            actor=self.admin,
            first_name="C",
            last_name="X",
            email="crm-client@test.invalid",
            phone="",
            company_name="Client Co",
            account_manager_id=None,
        )
        cp = client_user.client_profile
        order = create_order(
            actor=self.admin,
            client_public_id=cp.public_id,
            service_slug=self.service.slug,
            package_slug=self.package.slug,
        )
        lifecycle.advance_order(
            actor=self.admin,
            order_public_id=order.public_id,
            to_stage=OrderWorkflowStage.REQUIREMENTS_REVIEW,
        )
        order.refresh_from_db()
        self.assertEqual(order.workflow_stage, OrderWorkflowStage.REQUIREMENTS_REVIEW)

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_create_task_via_post(self, _mock):
        client_user = create_client(
            actor=self.admin,
            first_name="T",
            last_name="C",
            email="task-client@test.invalid",
            phone="",
            company_name="Task Co",
            account_manager_id=None,
        )
        order = create_order(
            actor=self.admin,
            client_public_id=client_user.client_profile.public_id,
            service_slug=self.service.slug,
            package_slug=self.package.slug,
        )
        response = self.http.post(
            reverse("admin_portal:action_create_task"),
            {
                "order_id": order.public_id,
                "title": "New edit",
                "description": "Do work",
                "priority": "high",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.assertTrue(Task.objects.filter(order=order, title="New edit").exists())

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_manual_payment_record(self, _mock):
        client_user = create_client(
            actor=self.admin,
            first_name="P",
            last_name="Y",
            email="pay-client@test.invalid",
            phone="",
            company_name="Pay Co",
            account_manager_id=None,
        )
        order = create_order(
            actor=self.admin,
            client_public_id=client_user.client_profile.public_id,
            service_slug=self.service.slug,
            package_slug=self.package.slug,
        )
        pay = lifecycle.create_payment_record(
            actor=self.admin,
            order_public_id=order.public_id,
            amount=Decimal("500.00"),
        )
        self.assertEqual(pay.status, "pending")
        lifecycle.record_payment_manually(actor=self.admin, payment_public_id=pay.public_id, reference="REF-1")
        pay.refresh_from_db()
        self.assertEqual(pay.status, "recorded")