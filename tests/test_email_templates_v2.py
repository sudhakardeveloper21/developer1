"""Render transactional email templates (no SMTP)."""

from django.test import TestCase

from apps.core.email import EmailService


class TransactionalTemplateTests(TestCase):
    def _assert_template(self, base: str):
        result = EmailService().send_template_email(
            template_base=base,
            subject="Test",
            to="template-test@test.invalid",
            context={
                "first_name": "Test",
                "order_id": "ORD-0001",
                "task_id": "TSK-0001",
                "title": "Title",
                "package_name": "Pkg",
                "stage": "production",
                "action_url": "http://localhost/",
                "activation_link": "http://localhost/activate/x/",
                "expires_hours": 72,
                "related_id": "TSK-0001",
                "message": "Body",
            },
            raise_on_failure=True,
        )
        self.assertTrue(result.success)

    def test_v2_templates_exist(self):
        for base in (
            "account_invitation",
            "login_otp",
            "password_recovery_otp",
            "order_confirmation",
            "order_update",
            "order_completion",
            "task_assignment",
            "task_update",
            "deliverable_ready",
            "account_status",
            "generic_notification",
        ):
            with self.subTest(base=base):
                self._assert_template(base)