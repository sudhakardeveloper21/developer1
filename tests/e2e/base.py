"""E2E base: LiveServer + PostgreSQL test DB guard (TransactionTestCase)."""

from __future__ import annotations

import os

from django.conf import settings
from django.contrib.staticfiles.testing import StaticLiveServerTestCase
from django.db import connection

# Playwright sync API is compatible with Django live server when this is set.
os.environ.setdefault("DJANGO_ALLOW_ASYNC_UNSAFE", "true")


class E2ELiveServerTestCase(StaticLiveServerTestCase):
    """Ensure live browser tests never target the application database."""

    @classmethod
    def setUpClass(cls):
        db = settings.DATABASES["default"]
        test_name = db.get("TEST", {}).get("NAME")
        app_name = getattr(settings, "APPLICATION_DATABASE_NAME", None) or db.get("NAME")
        if not test_name:
            raise AssertionError("Set DJANGO_TEST_DATABASE in .env before running E2E tests.")
        if test_name == app_name:
            raise AssertionError("Test database name must differ from application database name.")
        super().setUpClass()
        active_name = connection.settings_dict.get("NAME")
        if active_name != test_name:
            raise AssertionError(f"Tests must run against {test_name!r}, not {active_name!r}.")