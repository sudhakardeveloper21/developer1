from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, override_settings
from django.urls import reverse

from apps.accounts.models import AccountStatus, UserRole
from tests.base import SafePostgresTestCase

User = get_user_model()


class PasswordLoginTests(SafePostgresTestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.password = "Secure-Login-Phase4!"
        self.super_admin = User.objects.create_user(
            email="super-login@test.invalid",
            password=self.password,
            first_name="Super",
            last_name="Admin",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_staff=True,
            is_superuser=True,
        )
        self.employee = User.objects.create_user(
            email="employee-login@test.invalid",
            password=self.password,
            first_name="Emp",
            last_name="User",
            role=UserRole.PRODUCER,
            account_status=AccountStatus.ACTIVE,
        )
        self.inactive = User.objects.create_user(
            email="inactive@test.invalid",
            password=self.password,
            first_name="In",
            last_name="Active",
            role=UserRole.CLIENT,
            account_status=AccountStatus.INACTIVE,
            is_active=False,
        )

    def test_uses_configured_test_database_name(self):
        test_name = settings.DATABASES["default"]["TEST"]["NAME"]
        app_name = settings.APPLICATION_DATABASE_NAME
        self.assertEqual(test_name, "content_club_test_db")
        self.assertNotEqual(test_name, app_name)
        from django.db import connection

        self.assertEqual(connection.settings_dict["NAME"], test_name)

    def test_login_page_public(self):
        response = self.client.get(reverse("accounts:login"))
        self.assertEqual(response.status_code, 200)

    def test_valid_login_super_admin_redirect(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email, "password": self.password},
        )
        self.assertRedirects(response, reverse("admin_portal:dashboard"), fetch_redirect_response=False)

    def test_case_insensitive_email_login(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email.upper(), "password": self.password},
        )
        self.assertRedirects(response, reverse("admin_portal:dashboard"), fetch_redirect_response=False)

    def test_invalid_password(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email, "password": "wrong"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Invalid email or password")

    def test_invalid_email(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"email": "nobody@test.invalid", "password": self.password},
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Invalid email or password")

    def test_empty_email(self):
        response = self.client.post(reverse("accounts:login"), {"email": "", "password": self.password})
        self.assertEqual(response.status_code, 200)
        self.assertFormError(response.context["form"], "email", "This field is required.")

    def test_empty_password(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email, "password": ""},
        )
        self.assertEqual(response.status_code, 200)
        self.assertFormError(response.context["form"], "password", "This field is required.")

    def test_inactive_account(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"email": self.inactive.email, "password": self.password},
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Invalid email or password")

    @override_settings(LOGIN_RATE_LIMIT_ATTEMPTS=3, LOGIN_RATE_LIMIT_WINDOW=900)
    def test_rate_limiting_blocks_after_failures(self):
        url = reverse("accounts:login")
        for _ in range(3):
            self.client.post(url, {"email": self.super_admin.email, "password": "bad"})
        response = self.client.post(url, {"email": self.super_admin.email, "password": "bad"})
        self.assertContains(response, "Too many login attempts")

    @override_settings(LOGIN_RATE_LIMIT_ATTEMPTS=3, LOGIN_RATE_LIMIT_WINDOW=900)
    def test_rate_limiting_by_client_ip(self):
        url = reverse("accounts:login")
        for i in range(3):
            self.client.post(url, {"email": f"ip-limit-{i}@test.invalid", "password": "bad"})
        response = self.client.post(
            url,
            {"email": "other-user@test.invalid", "password": "bad"},
        )
        self.assertContains(response, "Too many login attempts")

    @override_settings(LOGIN_RATE_LIMIT_ATTEMPTS=3, LOGIN_RATE_LIMIT_WINDOW=900)
    def test_rate_limiting_by_email_across_ips(self):
        url = reverse("accounts:login")
        for i in range(3):
            client = Client(REMOTE_ADDR=f"198.51.100.{i}")
            client.post(url, {"email": self.super_admin.email, "password": "bad"})
        client = Client(REMOTE_ADDR="198.51.100.99")
        response = client.post(url, {"email": self.super_admin.email, "password": "bad"})
        self.assertContains(response, "Too many login attempts")

    def test_csrf_required_on_login(self):
        csrf_client = Client(enforce_csrf_checks=True)
        response = csrf_client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email, "password": self.password},
        )
        self.assertEqual(response.status_code, 403)

    def test_unsafe_redirect_rejected(self):
        response = self.client.post(
            reverse("accounts:login"),
            {
                "email": self.super_admin.email,
                "password": self.password,
                "next": "http://evil.example/phish",
            },
        )
        self.assertRedirects(response, reverse("admin_portal:dashboard"), fetch_redirect_response=False)

    def test_persistent_session_expiry_not_browser_only(self):
        self.client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email, "password": self.password},
        )
        session = self.client.session
        expiry_age = session.get_expiry_age()
        self.assertGreater(expiry_age, 60 * 60 * 24)
        self.assertLessEqual(expiry_age, settings.SESSION_COOKIE_AGE)

    def test_login_rotates_session_key(self):
        self.client.get(reverse("accounts:login"))
        prior_key = self.client.session.session_key
        self.client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email, "password": self.password},
        )
        self.assertNotEqual(prior_key, self.client.session.session_key)

    def test_rolling_session_refresh_on_request(self):
        self.assertTrue(settings.SESSION_SAVE_EVERY_REQUEST)

    def test_session_cookie_not_marked_browser_close(self):
        self.assertFalse(settings.SESSION_EXPIRE_AT_BROWSER_CLOSE)

    def test_dashboard_requires_login(self):
        response = self.client.get(reverse("admin_portal:dashboard"))
        self.assertEqual(response.status_code, 302)
        self.assertIn("/login/", response["Location"])

    def test_dashboard_cache_control_when_authenticated(self):
        self.client.login(username=self.super_admin.email, password=self.password)
        response = self.client.get(reverse("admin_portal:dashboard"))
        self.assertIn("no-store", response.get("Cache-Control", ""))

    def test_employee_blocked_from_admin_portal(self):
        self.client.login(username=self.employee.email, password=self.password)
        response = self.client.get(reverse("admin_portal:dashboard"))
        self.assertRedirects(response, reverse("accounts:access_denied"), fetch_redirect_response=False)

    def test_super_admin_blocked_from_employee_portal(self):
        self.client.login(username=self.super_admin.email, password=self.password)
        response = self.client.get(reverse("employee_portal:dashboard"))
        self.assertRedirects(response, reverse("accounts:access_denied"), fetch_redirect_response=False)

    def test_authenticated_login_redirects_to_dashboard(self):
        self.client.login(username=self.super_admin.email, password=self.password)
        response = self.client.get(reverse("accounts:login"))
        self.assertRedirects(response, reverse("admin_portal:dashboard"), fetch_redirect_response=False)

    def test_logout_post_required(self):
        self.client.login(username=self.super_admin.email, password=self.password)
        response = self.client.get(reverse("accounts:logout"))
        self.assertEqual(response.status_code, 405)

    def test_logout_clears_session(self):
        self.client.login(username=self.super_admin.email, password=self.password)
        response = self.client.post(reverse("accounts:logout"))
        self.assertRedirects(response, reverse("accounts:login"), fetch_redirect_response=False)
        response = self.client.get(reverse("admin_portal:dashboard"))
        self.assertEqual(response.status_code, 302)
        self.assertIn("/login/", response["Location"])

    def test_session_engine_is_database(self):
        self.assertEqual(settings.SESSION_ENGINE, "django.contrib.sessions.backends.db")