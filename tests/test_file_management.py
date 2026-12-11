from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, override_settings
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, UserRole
from apps.core.files.validation import validate_upload
from apps.core.models import Attachment, Organization, Package, Service
from apps.crm.services import create_client, create_order
from apps.orders.models import Order
from apps.tasks.models import Task
from tests.base import SafePostgresTestCase

User = get_user_model()


@override_settings(MEDIA_ROOT="C:/urban nexus projects/content club crm/test_media_uploads")
class FileManagementTests(SafePostgresTestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="File Test Org", status="active")
        self.admin = User.objects.create_user(
            email="file-admin@test.invalid",
            password="File-Admin-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_staff=True,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org, department="Ops")
        self.service = Service.objects.create(slug="video-test", name="Video Test", status="active")
        self.package = Package.objects.create(
            service=self.service,
            slug="starter",
            name="Starter",
            base_price="1000.00",
            status="active",
        )
        self.client_http = Client()
        self.client_http.force_login(self.admin)

    def test_validate_rejects_executable(self):
        bad = SimpleUploadedFile("virus.exe", b"MZ", content_type="application/octet-stream")
        with self.assertRaises(Exception):
            validate_upload(bad)

    def test_attachment_upload_and_download(self):
        from unittest.mock import patch

        with patch("apps.crm.services.send_invitation_email", return_value=True):
            client_user = create_client(
                actor=self.admin,
                first_name="C",
                last_name="One",
                email="file-client@test.invalid",
                phone="",
                company_name="Co",
                account_manager_id=None,
            )
        cp = client_user.client_profile
        order = create_order(
            actor=self.admin,
            client_public_id=cp.public_id,
            service_slug=self.service.slug,
            package_slug=self.package.slug,
            requirements="Need video",
            priority="medium",
            quantity=1,
        )
        from apps.crm.services import create_employee, create_task

        with patch("apps.crm.services.send_invitation_email", return_value=True):
            emp_user = create_employee(
                actor=self.admin,
                first_name="E",
                last_name="One",
                email="file-emp@test.invalid",
                phone="",
                role="producer",
                department="Post",
                designation="Editor",
            )
        emp_id = emp_user.employee_profile.public_id
        task = create_task(
            actor=self.admin,
            order_public_id=order.public_id,
            title="Edit reel",
            description="",
            employee_public_id=emp_id,
            priority="medium",
        )
        pdf = SimpleUploadedFile("brief.pdf", b"%PDF-1.4 test", content_type="application/pdf")
        response = self.client_http.post(
            reverse("admin_portal:upload_task_attachment", args=[task.public_id]),
            {"file": pdf},
        )
        self.assertEqual(response.status_code, 302)
        attachment = Attachment.objects.filter(task=task).first()
        self.assertIsNotNone(attachment)
        self.assertTrue(attachment.stored_file.name.startswith("private/"))
        dl = self.client_http.get(reverse("attachment_download", args=[attachment.id]))
        self.assertEqual(dl.status_code, 200)
        self.assertIn("brief.pdf", dl.get("Content-Disposition", ""))