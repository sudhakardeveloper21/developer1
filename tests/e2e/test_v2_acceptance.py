"""V2 final acceptance — Playwright (test DB, isolated accounts)."""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, override_settings
from django.utils import timezone
from playwright.sync_api import sync_playwright

from apps.accounts.models import AccountInvitation, AccountStatus, UserRole
from apps.core.models import Attachment
from apps.crm import lifecycle
from apps.crm.services import create_order, create_task
from apps.orders.models import Order, OrderWorkflowStage
from apps.tasks.models import Task, TaskStatus
from tests.e2e.base import E2ELiveServerTestCase
from tests.e2e.helpers import E2E_PASSWORD, create_e2e_client, create_e2e_employee, playwright_login, seed_e2e_org

User = get_user_model()
KNOWN_OTP = "042815"


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class V2AcceptanceBrowserTests(E2ELiveServerTestCase):
    def setUp(self):
        self.org, self.admin, self.service, self.package = seed_e2e_org()
        self.client_profile = create_e2e_client(self.org, self.admin)
        self.client_email = self.client_profile.user.email
        self.admin_email = self.admin.email
        self.producer = create_e2e_employee(self.org, UserRole.PRODUCER, "e2e-producer@test.invalid")

    def test_password_login_admin_dashboard(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            playwright_login(page, self.live_server_url, self.admin_email)
            page.wait_for_url("**/admin-portal/**")
            self.assertIn("admin-portal", page.url)
            browser.close()

    def test_unauthorized_client_admin_portal(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            playwright_login(page, self.live_server_url, self.client_email)
            page.goto(f"{self.live_server_url}/admin-portal/dashboard/")
            self.assertNotIn("/admin-portal/dashboard", page.url)
            browser.close()

    def test_otp_login_flow(self):
        mail.outbox.clear()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            with patch("apps.accounts.otp.generate_otp_code", return_value=KNOWN_OTP):
                page.goto(f"{self.live_server_url}/login/")
                page.get_by_role("button", name="Email OTP").click()
                page.locator('form[action*="otp"]').locator('input[name="email"]').fill(self.admin_email)
                page.locator('form[action*="otp"]').locator('button[type="submit"]').click()
                page.wait_for_url("**/login/verify/**")
                boxes = page.locator("[data-otp-box]")
                for i, digit in enumerate(KNOWN_OTP):
                    boxes.nth(i).fill(digit)
                page.locator("[data-otp-verify-submit]").click()
                page.wait_for_url("**/admin-portal/**")
            self.assertGreaterEqual(len(mail.outbox), 1)
            browser.close()

    def test_invitation_activation_page(self):
        pending = User.objects.create_user(
            email="e2e-invite@test.invalid",
            password="unused",
            role=UserRole.PRODUCER,
            account_status=AccountStatus.PENDING,
            is_active=False,
        )
        AccountInvitation.objects.create(
            user=pending,
            token="e2e-test-token-accept",
            purpose=AccountInvitation.Purpose.EMPLOYEE,
            expires_at=timezone.now() + timedelta(days=3),
        )
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            page.goto(f"{self.live_server_url}/activate/e2e-test-token-accept/")
            self.assertIn("password", page.content().lower())
            browser.close()

    def test_eight_stage_workflow_and_deliverable_download(self):
        order = create_order(
            actor=self.admin,
            client_public_id=self.client_profile.public_id,
            service_slug=self.service.slug,
            package_slug=self.package.slug,
            requirements="E2E workflow",
        )
        task = create_task(
            actor=self.admin,
            order_public_id=order.public_id,
            title="E2E deliverable task",
            description="Test",
            employee_public_id=self.producer.public_id,
        )
        for stage in (
            OrderWorkflowStage.REQUIREMENTS_REVIEW,
            OrderWorkflowStage.ASSIGNED,
            OrderWorkflowStage.PRODUCTION,
            OrderWorkflowStage.QUALITY_REVIEW,
            OrderWorkflowStage.CLIENT_REVIEW,
            OrderWorkflowStage.FINAL_DELIVERY,
            OrderWorkflowStage.COMPLETED,
        ):
            lifecycle.advance_order(actor=self.admin, order_public_id=order.public_id, to_stage=stage, note="E2E")
        task_obj = Task.objects.get(pk=task.pk)
        task_obj.status = TaskStatus.REVIEW
        task_obj.save()
        from apps.core.files.service import save_attachment

        f = SimpleUploadedFile("e2e.txt", b"deliverable", content_type="text/plain")
        att = save_attachment(
            user=self.producer.user,
            file_obj=f,
            task=task_obj,
            order=order,
            purpose=Attachment.Purpose.DELIVERABLE,
            client_visible=True,
        )
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            playwright_login(page, self.live_server_url, self.client_email)
            page.goto(f"{self.live_server_url}/client/tasks/{task_obj.public_id}/")
            self.assertIn("E2E deliverable", page.content())
            self.assertIn(str(att.id), page.content())
            browser.close()
        http = Client()
        http.force_login(self.client_profile.user)
        dl = http.get(f"/files/{att.id}/download/")
        self.assertEqual(dl.status_code, 200)
        order = Order.objects.get(pk=order.pk)
        self.assertEqual(order.workflow_stage, OrderWorkflowStage.COMPLETED)

    def test_responsive_login_layouts(self):
        viewports = [(1440, 900), (1280, 800), (768, 1024), (390, 844)]
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            for w, h in viewports:
                page = browser.new_page(viewport={"width": w, "height": h})
                resp = page.goto(f"{self.live_server_url}/login/")
                self.assertTrue(resp.ok)
                page.close()
            browser.close()