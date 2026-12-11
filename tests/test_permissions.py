from django.test import Client, TestCase
from django.urls import reverse

from apps.accounts.models import AccountStatus, UserRole
from apps.accounts.permissions import Perm, user_has_permission
from tests.base import SafePostgresTestCase
from django.contrib.auth import get_user_model

User = get_user_model()


class PermissionMatrixTests(TestCase):
    def test_super_admin_has_manage_perms(self):
        u = User(role=UserRole.SUPER_ADMIN, is_superuser=True)
        self.assertTrue(user_has_permission(u, Perm.CLIENT_MANAGE))

    def test_client_denied_admin_manage(self):
        u = User(role=UserRole.CLIENT)
        self.assertFalse(user_has_permission(u, Perm.ADMIN_MANAGE))


class WorkspaceAccessTests(SafePostgresTestCase):
    def setUp(self):
        self.super = User.objects.create_user(
            email="perm-super@test.invalid",
            password="Perm-Super-Pass-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_staff=True,
            is_superuser=True,
        )
        self.client_user = User.objects.create_user(
            email="perm-client@test.invalid",
            password="Perm-Client-Pass-1!",
            role=UserRole.CLIENT,
            account_status=AccountStatus.ACTIVE,
        )
        self.client = Client()

    def test_client_cannot_access_admin_dashboard(self):
        self.client.force_login(self.client_user)
        response = self.client.get(reverse("admin_portal:dashboard"))
        self.assertEqual(response.status_code, 302)

    def test_super_admin_reaches_admin_dashboard(self):
        self.client.force_login(self.super)
        response = self.client.get(reverse("admin_portal:dashboard"))
        self.assertEqual(response.status_code, 200)