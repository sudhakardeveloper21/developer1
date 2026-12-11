from django.urls import reverse, resolve

from tests.base import SafePostgresTestCase


class RouteSmokeTests(SafePostgresTestCase):
    PUBLIC_ROUTES = [
        "storefront:home",
        "storefront:services",
        "storefront:packages",
        "storefront:lp_content_club",
        "storefront:classic_home",
        "orders:order_start",
        "accounts:login",
        "accounts:login_otp",
        "accounts:register",
    ]

    WORKSPACE_ROUTES = [
        "admin_portal:dashboard",
        "admin_portal:clients",
        "admin_portal:production",
        "employee_portal:dashboard",
        "employee_portal:tasks",
        "client_portal:dashboard",
        "client_portal:tasks",
    ]

    def test_public_urls_resolve(self):
        for name in self.PUBLIC_ROUTES:
            path = reverse(name)
            self.assertTrue(resolve(path))

    def test_workspace_urls_resolve(self):
        for name in self.WORKSPACE_ROUTES:
            path = reverse(name)
            self.assertTrue(resolve(path))

    def test_public_pages_render(self):
        for name in self.PUBLIC_ROUTES:
            response = self.client.get(reverse(name))
            self.assertEqual(response.status_code, 200, msg=name)

    def test_workspace_pages_require_login(self):
        login_url = reverse("accounts:login")
        for name in self.WORKSPACE_ROUTES:
            response = self.client.get(reverse(name))
            self.assertEqual(response.status_code, 302, msg=name)
            self.assertIn(login_url, response["Location"])