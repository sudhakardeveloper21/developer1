from django.conf import settings
from django.db import connection
from django.test import TestCase


class SafePostgresTestCase(TestCase):
    """Ensure tests never target the live application database."""

    @classmethod
    def setUpClass(cls):
        db = settings.DATABASES["default"]
        test_name = db.get("TEST", {}).get("NAME")
        app_name = getattr(settings, "APPLICATION_DATABASE_NAME", None) or db.get("NAME")
        if not test_name:
            raise AssertionError(
                "Set DJANGO_TEST_DATABASE in .env (e.g. content_club_test_db) before running DB tests."
            )
        if test_name == app_name:
            raise AssertionError("Test database name must differ from application database name.")
        super().setUpClass()
        active_name = connection.settings_dict.get("NAME")
        if active_name != test_name:
            raise AssertionError(
                f"Tests must run against {test_name!r}, not {active_name!r}."
            )