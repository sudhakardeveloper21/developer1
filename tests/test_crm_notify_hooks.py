from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings

from apps.accounts.models import AccountStatus, AdministratorProfile, ClientProfile, EmployeeProfile, UserRole
from apps.core.models import InAppNotification, Organization, Package, Service
from apps.crm import services as crm
from tests.base import SafePostgresTestCase

User = get_user_model()


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class OrderTaskNotificationTests(SafePostgresTestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="Notify Org", status="active")
        self.admin = User.objects.create_user(
            email="notify-admin@test.invalid",
            password="Notify-Admin-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_staff=True,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org, department="Ops")
        self.service = Service.objects.create(slug="notify-svc", name="Notify Svc", status="active")
        self.package = Package.objects.create(
            service=self.service, slug="notify-pkg", name="Pkg", base_price="100.00", status="active"
        )

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_create_order_queues_confirmation(self, _mock):
        crm.create_client(
            actor=self.admin,
            first_name="C",
            last_name="User",
            email="notify-client@example.com",
            phone="1",
            company_name="Co",
        )
        client_profile = ClientProfile.objects.get(user__email="notify-client@example.com")
        with self.captureOnCommitCallbacks(execute=True):
            order = crm.create_order(
                actor=self.admin,
                client_public_id=client_profile.public_id,
                service_slug=self.service.slug,
                package_slug=self.package.slug,
            )
        note = InAppNotification.objects.filter(
            related_public_id=order.public_id, dedupe_key__startswith="order-created"
        ).first()
        self.assertIsNotNone(note)
        self.assertEqual(note.recipient.email, "notify-client@example.com")

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_create_task_with_assignee_notifies(self, _mock):
        crm.create_client(
            actor=self.admin,
            first_name="C",
            last_name="User",
            email="notify-client2@example.com",
            phone="1",
            company_name="Co",
        )
        client_profile = ClientProfile.objects.get(user__email="notify-client2@example.com")
        emp_user = User.objects.create_user(
            email="notify-emp@example.com",
            password="Emp-Notify-1!",
            role=UserRole.PRODUCER,
            account_status=AccountStatus.ACTIVE,
        )
        emp = EmployeeProfile.objects.create(
            user=emp_user,
            organization=self.org,
            public_id="EMP-NOTIFY",
            department="Prod",
        )
        with self.captureOnCommitCallbacks(execute=True):
            order = crm.create_order(
                actor=self.admin,
                client_public_id=client_profile.public_id,
                service_slug=self.service.slug,
                package_slug=self.package.slug,
            )
            task = crm.create_task(
                actor=self.admin,
                order_public_id=order.public_id,
                title="Edit video",
                description="",
                employee_public_id=emp.public_id,
            )
        note = InAppNotification.objects.filter(related_public_id=task.public_id, dedupe_key__startswith="task-assign").first()
        self.assertIsNotNone(note)
        self.assertEqual(note.recipient_id, emp_user.pk)