from django.test import TestCase

from apps.accounts.permission_matrix import all_roles_summary, matrix_for_role
from apps.accounts.models import UserRole
from apps.accounts.permissions import Perm, user_has_permission


class PermissionMatrixDisplayTests(TestCase):
    def test_seven_roles_matrix_generated(self):
        summary = all_roles_summary()
        self.assertEqual(len(summary), 7)

    def test_super_admin_manage_permissions(self):
        row = matrix_for_role(UserRole.SUPER_ADMIN)[0]
        self.assertTrue(row["cells"]["edit"])
        from django.contrib.auth import get_user_model

        User = get_user_model()
        u = User(role=UserRole.SUPER_ADMIN, is_superuser=True)
        self.assertTrue(user_has_permission(u, Perm.CLIENT_MANAGE))

    def test_client_cannot_manage_orders(self):
        from django.contrib.auth import get_user_model

        User = get_user_model()
        u = User(role=UserRole.CLIENT)
        self.assertFalse(user_has_permission(u, Perm.ORDER_MANAGE))