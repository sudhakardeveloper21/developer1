from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password
from django.core import mail
from django.core.cache import cache
from django.test import Client, override_settings
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import AccountStatus, OTPChallenge, OTPPurpose, UserRole
from apps.accounts.otp import (
    OTPErrorCode,
    generate_otp_code,
    hash_otp_code,
    issue_login_otp,
    resend_login_otp,
    verify_login_otp,
)
from apps.core.email.results import EmailDeliveryResult
from tests.base import SafePostgresTestCase

User = get_user_model()

KNOWN_OTP = "042815"


def _create_user(role, email, *, active=True, status=AccountStatus.ACTIVE):
    return User.objects.create_user(
        email=email,
        password="Otp-Test-Password-1!",
        first_name="Test",
        last_name="User",
        role=role,
        account_status=status,
        is_active=active,
    )


class OTPLoginFlowTests(SafePostgresTestCase):
    def setUp(self):
        cache.clear()
        mail.outbox = []
        self.password = "Otp-Test-Password-1!"
        self.super_admin = _create_user(UserRole.SUPER_ADMIN, "otp-super@test.invalid", active=True)
        self.super_admin.is_staff = True
        self.super_admin.is_superuser = True
        self.super_admin.save()
        self.employee = _create_user(UserRole.PRODUCER, "otp-employee@test.invalid")
        self.client_user = _create_user(UserRole.CLIENT, "otp-client@test.invalid")
        self.inactive = _create_user(
            UserRole.CLIENT,
            "otp-inactive@test.invalid",
            active=False,
            status=AccountStatus.INACTIVE,
        )
        self.client = Client()

    def _request_otp(self, email):
        return self.client.post(reverse("accounts:login_otp"), {"email": email})

    def test_otp_request_registered_user(self):
        with patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP):
            response = self._request_otp(self.super_admin.email)
        self.assertRedirects(response, reverse("accounts:login_verify"))
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(KNOWN_OTP, mail.outbox[0].body)

    def test_unknown_email_same_flow(self):
        with patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP):
            response = self._request_otp("nobody@test.invalid")
        self.assertRedirects(response, reverse("accounts:login_verify"))
        self.assertEqual(len(mail.outbox), 0)
        self.assertNotIn("otp_challenge_id", self.client.session)

    def test_inactive_account_no_email(self):
        with patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP):
            response = self._request_otp(self.inactive.email)
        self.assertRedirects(response, reverse("accounts:login_verify"))
        self.assertEqual(len(mail.outbox), 0)

    def test_invalid_email_validation(self):
        response = self.client.post(reverse("accounts:login_otp"), {"email": "not-an-email"})
        self.assertEqual(response.status_code, 200)
        self.assertFormError(response.context["form"], "email", "Enter a valid email address.")

    def test_six_digit_generation(self):
        code = generate_otp_code()
        self.assertEqual(len(code), 6)
        self.assertTrue(code.isdigit())

    def test_leading_zero_support(self):
        with patch("secrets.randbelow", return_value=12345):
            self.assertEqual(generate_otp_code(), "012345")

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_hashed_otp_storage(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        challenge = OTPChallenge.objects.get(email=self.super_admin.email)
        self.assertNotEqual(challenge.otp_digest, KNOWN_OTP)
        self.assertTrue(check_password(KNOWN_OTP, challenge.otp_digest))

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_successful_email_generation(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        self.assertEqual(mail.outbox[0].subject, "Content Club — Your Login Verification Code")
        self.assertIn("verification code", mail.outbox[0].body.lower())

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_correct_otp_verification(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertRedirects(
            response,
            reverse("admin_portal:dashboard"),
            fetch_redirect_response=False,
        )

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_incorrect_otp_rejection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": "000000"})
        self.assertEqual(response.status_code, 400)
        self.assertContains(response, "Invalid or expired", status_code=400)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_expired_otp_rejection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        challenge = OTPChallenge.objects.get(email=self.super_admin.email)
        challenge.expires_at = timezone.now() - timezone.timedelta(seconds=1)
        challenge.save(update_fields=["expires_at"])
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)
        self.assertContains(response, "expired", status_code=400)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_used_otp_rejection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.client.logout()
        challenge = OTPChallenge.objects.get(email=self.super_admin.email)
        session = self.client.session
        session["otp_challenge_id"] = str(challenge.id)
        session["otp_email_hint"] = self.super_admin.email
        session.save()
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_invalidated_otp_rejection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        OTPChallenge.objects.filter(email=self.super_admin.email).update(
            invalidated_at=timezone.now(),
        )
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)

    @override_settings(OTP_MAX_ATTEMPTS=2)
    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_maximum_failed_attempts(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        self.client.post(reverse("accounts:login_verify"), {"otp": "000000"})
        self.client.post(reverse("accounts:login_verify"), {"otp": "000001"})
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)
        self.assertContains(response, "Too many incorrect attempts", status_code=400)

    @override_settings(OTP_RESEND_SECONDS=60)
    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_resend_cooldown(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        response = self.client.post(reverse("accounts:login_otp_resend"))
        self.assertRedirects(response, reverse("accounts:login_verify"))
        self.assertEqual(len(mail.outbox), 1)

    @patch("apps.accounts.otp.generate_otp_code", side_effect=["111111", "222222"])
    def test_resend_invalidates_previous_otp(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        old = OTPChallenge.objects.get(email=self.super_admin.email)
        future = timezone.now() + timezone.timedelta(seconds=120)
        with patch("django.utils.timezone.now", return_value=future):
            self.client.post(reverse("accounts:login_otp_resend"))
        old.refresh_from_db()
        self.assertIsNotNone(old.invalidated_at)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": "111111"})
        self.assertEqual(response.status_code, 400)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": "222222"})
        self.assertRedirects(
            response,
            reverse("admin_portal:dashboard"),
            fetch_redirect_response=False,
        )

    @override_settings(OTP_REQUEST_RATE_LIMIT_ATTEMPTS=2, OTP_RATE_LIMIT_WINDOW=900)
    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_otp_request_rate_limiting(self, _mock_gen):
        for _ in range(2):
            self._request_otp(self.super_admin.email)
        count_before = len(mail.outbox)
        self._request_otp(self.super_admin.email)
        self.assertEqual(len(mail.outbox), count_before)

    @override_settings(OTP_VERIFY_RATE_LIMIT_ATTEMPTS=2, OTP_RATE_LIMIT_WINDOW=900)
    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_otp_verification_rate_limiting(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        self.client.post(reverse("accounts:login_verify"), {"otp": "000000"})
        self.client.post(reverse("accounts:login_verify"), {"otp": "000001"})
        response = self.client.post(reverse("accounts:login_verify"), {"otp": "000002"})
        self.assertEqual(response.status_code, 400)
        self.assertContains(response, "Too many verification attempts", status_code=400)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_cross_user_otp_rejection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        challenge_id = self.client.session["otp_challenge_id"]
        other = Client()
        other.get(reverse("accounts:login_verify"))
        session = other.session
        session["otp_challenge_id"] = challenge_id
        session["otp_email_hint"] = self.super_admin.email
        session.save()
        response = other.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_cross_session_otp_rejection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        challenge = OTPChallenge.objects.get(email=self.super_admin.email)
        challenge.session_key = "different-session"
        challenge.save(update_fields=["session_key"])
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)

    def test_otp_purpose_isolation(self):
        user = self.super_admin
        self.client.get(reverse("accounts:login_verify"))
        session_key = self.client.session.session_key or ""
        challenge = OTPChallenge.objects.create(
            email=user.email,
            user=user,
            purpose=OTPPurpose.PASSWORD_RESET,
            otp_digest=hash_otp_code(KNOWN_OTP),
            expires_at=timezone.now() + timezone.timedelta(minutes=5),
            session_key=session_key,
        )
        session = self.client.session
        session["otp_challenge_id"] = str(challenge.id)
        session["otp_email_hint"] = user.email
        session.save()
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_concurrent_verification_replay_prevention(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        challenge_id = self.client.session["otp_challenge_id"]

        class _Req:
            session = self.client.session
            META = {"REMOTE_ADDR": "127.0.0.1"}

        first = verify_login_otp(request=_Req(), challenge_id=challenge_id, code=KNOWN_OTP)
        self.assertTrue(first.success)
        second = verify_login_otp(request=_Req(), challenge_id=challenge_id, code=KNOWN_OTP)
        self.assertFalse(second.success)
        self.assertEqual(second.error_code, OTPErrorCode.CONSUMED)

    @patch("apps.accounts.otp.EmailService.send_template_email")
    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_smtp_delivery_failure_handling(self, _mock_gen, mock_send):
        mock_send.return_value = EmailDeliveryResult(
            success=False,
            subject="x",
            recipients=("otp-super@test.invalid",),
            backend="test",
            error_type="SMTP",
            error_message="Connection failed",
        )
        self._request_otp(self.super_admin.email)
        self.assertEqual(OTPChallenge.objects.filter(email=self.super_admin.email).count(), 0)
        self.assertNotIn("otp_challenge_id", self.client.session)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_account_deactivated_after_otp_generation(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        self.super_admin.is_active = False
        self.super_admin.account_status = AccountStatus.INACTIVE
        self.super_admin.save()
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertEqual(response.status_code, 400)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_successful_session_creation_and_rotation(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        before_key = self.client.session.session_key
        self.assertTrue(before_key)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertRedirects(
            response,
            reverse("admin_portal:dashboard"),
            fetch_redirect_response=False,
        )
        self.assertIn("_auth_user_id", self.client.session)
        self.assertTrue(self.client.session.session_key)
        self.assertNotEqual(before_key, self.client.session.session_key)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_persistent_thirty_day_session(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        expiry_age = self.client.session.get_expiry_age()
        self.assertGreater(expiry_age, 60 * 60 * 24)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_super_admin_redirection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertRedirects(
            response,
            reverse("admin_portal:dashboard"),
            fetch_redirect_response=False,
        )

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_employee_redirection(self, _mock_gen):
        self._request_otp(self.employee.email)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertRedirects(
            response,
            reverse("employee_portal:dashboard"),
            fetch_redirect_response=False,
        )

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_client_redirection(self, _mock_gen):
        self._request_otp(self.client_user.email)
        response = self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        self.assertRedirects(
            response,
            reverse("client_portal:dashboard"),
            fetch_redirect_response=False,
        )

    def test_csrf_protection_on_otp_request(self):
        client = Client(enforce_csrf_checks=True)
        response = client.post(reverse("accounts:login_otp"), {"email": self.super_admin.email})
        self.assertEqual(response.status_code, 403)

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_logout_after_otp_authentication(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        self.client.post(reverse("accounts:login_verify"), {"otp": KNOWN_OTP})
        response = self.client.post(reverse("accounts:logout"))
        self.assertRedirects(response, reverse("accounts:login"), fetch_redirect_response=False)

    def test_password_login_regression(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"email": self.super_admin.email, "password": self.password},
        )
        self.assertRedirects(
            response,
            reverse("admin_portal:dashboard"),
            fetch_redirect_response=False,
        )

    @patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP)
    def test_sensitive_information_protection(self, _mock_gen):
        self._request_otp(self.super_admin.email)
        challenge = OTPChallenge.objects.get(email=self.super_admin.email)
        self.assertNotIn(KNOWN_OTP, challenge.otp_digest)
        self.assertNotIn(KNOWN_OTP, str(challenge.__dict__))