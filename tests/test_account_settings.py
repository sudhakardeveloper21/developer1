from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, UserRole
from apps.core.models import Organization
from tests.base import SafePostgresTestCase

User = get_user_model()


class AccountSettingsTests(SafePostgresTestCase):
    def setUp(self):
        mail.outbox = []
        self.org = Organization.objects.create(name="Acct Org", status="active")
        self.user = User.objects.create_user(
            email="acct@test.invalid",
            password="Acct-Old-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.user, organization=self.org)
        self.client = Client()
        self.client.force_login(self.user)

    def test_change_password_success(self):
        response = self.client.post(
            reverse("accounts:change_password"),
            {
                "current_password": "Acct-Old-1!",
                "new_password": "Acct-New-9!xx",
                "confirm_password": "Acct-New-9!xx",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("Acct-New-9!xx"))
        self.assertGreaterEqual(len(mail.outbox), 1)

    def test_change_password_wrong_current(self):
        response = self.client.post(
            reverse("accounts:change_password"),
            {
                "current_password": "wrong",
                "new_password": "Acct-New-9!xx",
                "confirm_password": "Acct-New-9!xx",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("Acct-Old-1!"))