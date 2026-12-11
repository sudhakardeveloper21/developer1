from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, UserRole
from apps.core.models import Organization
from tests.base import SafePostgresTestCase

User = get_user_model()


class AdminManagementTests(SafePostgresTestCase):
    def setUp(self):
        mail.outbox = []
        self.org = Organization.objects.create(name="Perm Org Test", status="active")
        self.super = User.objects.create_user(
            email="admin-mgmt-super@test.invalid",
            password="Admin-Mgmt-Super-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_staff=True,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.super, organization=self.org, department="Admin")
        self.client = Client()
        self.client.force_login(self.super)

    @patch("apps.crm.services.send_invitation_email", return_value=True)
    def test_create_administrator(self, _mock_send):
        response = self.client.post(
            reverse("admin_portal:action_create_administrator"),
            {
                "full_name": "Test Admin",
                "email": "new-admin@test.invalid",
                "phone": "+911234567890",
                "department": "Ops",
                "administrator_role": "Studio lead",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.assertTrue(User.objects.filter(email="new-admin@test.invalid").exists())
        self.assertTrue(AdministratorProfile.objects.filter(user__email="new-admin@test.invalid").exists())

    def test_duplicate_email_rejected(self):
        with patch("apps.crm.services.send_invitation_email", return_value=True):
            payload = {
                "full_name": "Dup",
                "email": "dup@test.invalid",
                "department": "Ops",
            }
            self.client.post(reverse("admin_portal:action_create_administrator"), payload)
            response = self.client.post(reverse("admin_portal:action_create_administrator"), payload)
        self.assertEqual(response.status_code, 302)
        self.assertEqual(User.objects.filter(email="dup@test.invalid").count(), 1)