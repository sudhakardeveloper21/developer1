from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.sessions.models import Session
from django.core import mail
from django.core.cache import cache
from django.test import Client, override_settings
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import AccountStatus, OTPChallenge, OTPPurpose, UserRole
from apps.accounts.otp import hash_otp_code
from tests.base import SafePostgresTestCase

User = get_user_model()
CODE = "591026"


class PasswordRecoveryTests(SafePostgresTestCase):
    def setUp(self):
        cache.clear()
        mail.outbox = []
        self.password = "Original-Strong-Pass-1!"
        self.new_password = "New-Strong-Pass-2!"
        self.user = User.objects.create_user(
            email="recovery@test.invalid",
            password=self.password,
            first_name="Rec",
            last_name="User",
            role=UserRole.PRODUCER,
            account_status=AccountStatus.ACTIVE,
        )
        self.client = Client()

    def _start_recovery(self):
        with patch("apps.accounts.password_recovery.generate_otp_code", return_value=CODE):
            return self.client.post(reverse("accounts:forgot_password"), {"email": self.user.email})

    def _verify_recovery(self):
        return self.client.post(reverse("accounts:forgot_password_verify"), {"otp": CODE})

    def test_recovery_request_and_email(self):
        with patch("apps.accounts.password_recovery.generate_otp_code", return_value=CODE):
            response = self._start_recovery()
        self.assertRedirects(response, reverse("accounts:forgot_password_verify"))
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Password Recovery", mail.outbox[0].subject)

    def test_unknown_email_generic_flow(self):
        with patch("apps.accounts.password_recovery.generate_otp_code", return_value=CODE):
            response = self.client.post(reverse("accounts:forgot_password"), {"email": "missing@test.invalid"})
        self.assertRedirects(response, reverse("accounts:forgot_password_verify"))
        self.assertEqual(len(mail.outbox), 0)

    def test_full_reset_invalidates_sessions(self):
        login_client = Client()
        login_client.force_login(self.user)
        self.assertTrue(Session.objects.exists())

        self._start_recovery()
        self._verify_recovery()
        response = self.client.post(
            reverse("accounts:reset_password"),
            {"password1": self.new_password, "password2": self.new_password},
        )
        self.assertRedirects(response, reverse("accounts:login"), fetch_redirect_response=False)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(self.new_password))
        self.assertFalse(self.user.check_password(self.password))
        self.assertGreaterEqual(len(mail.outbox), 2)

        login_response = login_client.get(reverse("employee_portal:dashboard"))
        self.assertEqual(login_response.status_code, 302)

    def test_login_otp_cannot_authorize_reset(self):
        with patch("apps.accounts.password_recovery.generate_otp_code", return_value=CODE):
            self.client.post(reverse("accounts:login_otp"), {"email": self.user.email})
        response = self.client.post(reverse("accounts:login_verify"), {"otp": CODE})
        self.assertNotIn("pr_grant_id", self.client.session)

    def test_recovery_otp_does_not_authenticate(self):
        self._start_recovery()
        self._verify_recovery()
        self.assertIn("pr_grant_id", self.client.session)
        self.assertNotIn("_auth_user_id", self.client.session)

    def test_purpose_isolation_recovery_vs_login(self):
        with patch("apps.accounts.otp.generate_otp_code", return_value=CODE):
            self.client.post(reverse("accounts:login_otp"), {"email": self.user.email})
        login_challenge = OTPChallenge.objects.get(purpose=OTPPurpose.LOGIN, email=self.user.email)
        session = self.client.session
        session["pr_challenge_id"] = str(login_challenge.pk)
        session["pr_email_hint"] = self.user.email
        session.save()
        response = self.client.post(reverse("accounts:forgot_password_verify"), {"otp": CODE})
        self.assertEqual(response.status_code, 400)

    @patch("apps.accounts.password_recovery.generate_otp_code", return_value=CODE)
    def test_weak_password_rejected(self, _mock):
        self._start_recovery()
        self._verify_recovery()
        response = self.client.post(
            reverse("accounts:reset_password"),
            {"password1": "123", "password2": "123"},
        )
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(self.password))

    def test_reset_requires_grant(self):
        response = self.client.get(reverse("accounts:reset_password"))
        self.assertRedirects(response, reverse("accounts:forgot_password"))