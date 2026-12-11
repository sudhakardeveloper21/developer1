from django.core import mail
from django.test import SimpleTestCase, TestCase, override_settings

from apps.core.email import EmailSendError, EmailService
from config.email import build_email_settings, validate_email_settings


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="noreply@test.invalid",
    EMAIL_SENDER_NAME="Content Club Test",
    APP_URL="http://testserver",
)
class EmailServiceTests(TestCase):
    def test_send_html_and_text(self):
        result = EmailService().send_template_email(
            template_base="system_test",
            subject="Test subject",
            to="user@example.invalid",
        )
        self.assertTrue(result.success)
        self.assertEqual(len(mail.outbox), 1)
        msg = mail.outbox[0]
        self.assertEqual(msg.subject, "Test subject")
        self.assertEqual(msg.to, ["user@example.invalid"])
        self.assertIn("SMTP configuration test", msg.body)
        self.assertEqual(len(msg.alternatives), 1)
        self.assertEqual(msg.alternatives[0][1], "text/html")

    def test_multiple_recipients(self):
        result = EmailService().send_template_email(
            template_base="system_test",
            subject="Multi",
            to=["a@example.invalid", "b@example.invalid"],
        )
        self.assertTrue(result.success)
        self.assertEqual(mail.outbox[0].to, ["a@example.invalid", "b@example.invalid"])

    def test_sender_name_in_from_header(self):
        EmailService().send_template_email(
            template_base="system_test",
            subject="From header",
            to="user@example.invalid",
            sender_name="Urban Nexus",
        )
        self.assertIn("Urban Nexus", mail.outbox[0].from_email)

    def test_missing_template_returns_failure(self):
        result = EmailService().send_template_email(
            template_base="nonexistent_template_xyz",
            subject="Bad",
            to="user@example.invalid",
        )
        self.assertFalse(result.success)
        self.assertEqual(len(mail.outbox), 0)

    def test_raise_on_failure(self):
        with self.assertRaises(EmailSendError):
            EmailService().send_template_email(
                template_base="nonexistent_template_xyz",
                subject="Bad",
                to="user@example.invalid",
                raise_on_failure=True,
            )


class EmailConfigTests(SimpleTestCase):
    def test_build_reads_smtp_flags(self):
        with self.settings(
            EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend",
            EMAIL_HOST="smtp.gmail.com",
            EMAIL_PORT="587",
            EMAIL_USE_TLS="True",
            EMAIL_USE_SSL="False",
            EMAIL_TIMEOUT="30",
            EMAIL_HOST_USER="sender@example.invalid",
            EMAIL_HOST_PASSWORD="secret-not-logged",
            DEFAULT_FROM_EMAIL="sender@example.invalid",
        ):
            # Re-read from os.environ via build_email_settings
            import os

            env = {
                "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                "EMAIL_HOST": "smtp.gmail.com",
                "EMAIL_PORT": "587",
                "EMAIL_USE_TLS": "True",
                "EMAIL_USE_SSL": "False",
                "EMAIL_TIMEOUT": "30",
                "EMAIL_HOST_USER": "sender@example.invalid",
                "EMAIL_HOST_PASSWORD": "secret-not-logged",
                "DEFAULT_FROM_EMAIL": "sender@example.invalid",
            }
            old = {k: os.environ.get(k) for k in env}
            try:
                os.environ.update(env)
                built = build_email_settings()
            finally:
                for key, value in old.items():
                    if value is None:
                        os.environ.pop(key, None)
                    else:
                        os.environ[key] = value

        self.assertFalse(built["EMAIL_USE_SSL"])
        self.assertEqual(built["EMAIL_TIMEOUT"], 30)
        self.assertTrue(built["EMAIL_USE_TLS"])

    def test_smtp_requires_credentials(self):
        errors = validate_email_settings(
            {
                "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                "EMAIL_HOST_USER": "",
                "EMAIL_HOST_PASSWORD": "",
                "DEFAULT_FROM_EMAIL": "",
                "EMAIL_USE_TLS": True,
                "EMAIL_USE_SSL": False,
                "EMAIL_PORT": 587,
            }
        )
        self.assertTrue(any("EMAIL_HOST_USER" in e for e in errors))

    def test_console_backend_skips_smtp_credential_requirements(self):
        errors = validate_email_settings(
            {
                "EMAIL_BACKEND": "django.core.mail.backends.console.EmailBackend",
                "EMAIL_HOST_USER": "",
                "EMAIL_HOST_PASSWORD": "",
                "DEFAULT_FROM_EMAIL": "",
                "EMAIL_USE_TLS": True,
                "EMAIL_USE_SSL": False,
                "EMAIL_PORT": 587,
            }
        )
        self.assertEqual(errors, [])