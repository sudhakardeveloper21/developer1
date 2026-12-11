"""Minimal Playwright smoke tests (local LiveServer, test DB)."""

from playwright.sync_api import sync_playwright

from tests.e2e.base import E2ELiveServerTestCase


class BrowserSmokeTests(E2ELiveServerTestCase):
    def test_login_page_loads(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            page.goto(f"{self.live_server_url}/login/")
            self.assertIn("login", page.content().lower())
            browser.close()

    def test_landing_page_loads(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            page.goto(f"{self.live_server_url}/")
            self.assertEqual(page.locator("body").count(), 1)
            browser.close()