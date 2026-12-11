from django.test import SimpleTestCase

from apps.accounts.models import UserRole
from apps.accounts.routing import (
    dashboard_url_name_for_user,
    user_may_access_workspace,
    workspace_for_role,
)


class RoleRoutingTests(SimpleTestCase):
    def test_super_admin_admin_workspace_only(self):
        self.assertEqual(workspace_for_role(UserRole.SUPER_ADMIN), "admin")
        self.assertTrue(user_may_access_workspace(_FakeUser(UserRole.SUPER_ADMIN), "admin"))
        self.assertFalse(user_may_access_workspace(_FakeUser(UserRole.SUPER_ADMIN), "employee"))

    def test_studio_manager_employee_workspace(self):
        self.assertEqual(workspace_for_role(UserRole.STUDIO_MANAGER), "employee")
        self.assertEqual(
            dashboard_url_name_for_user(_FakeUser(UserRole.STUDIO_MANAGER)),
            "employee_portal:dashboard",
        )

    def test_client_workspace(self):
        self.assertEqual(
            dashboard_url_name_for_user(_FakeUser(UserRole.CLIENT)),
            "client_portal:dashboard",
        )


class _FakeUser:
    def __init__(self, role):
        self.role = role