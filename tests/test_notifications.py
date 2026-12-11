from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, UserRole
from apps.core.models import InAppNotification, Organization
from apps.core.notifications.service import notify, retry_notification_email
from tests.base import SafePostgresTestCase

User = get_user_model()


class NotificationTests(SafePostgresTestCase):
    def setUp(self):
        mail.outbox = []
        self.org = Organization.objects.create(name="Notify Org", status="active")
        self.admin = User.objects.create_user(
            email="notify-admin@test.invalid",
            password="Notify-Admin-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org)
        self.other = User.objects.create_user(
            email="notify-other@test.invalid",
            password="Notify-Other-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.other, organization=self.org)

    def test_dedupe_prevents_duplicate(self):
        n1 = notify(
            recipient=self.admin,
            organization=self.org,
            notification_type="system",
            title="Test",
            dedupe_key="dup-1",
        )
        n2 = notify(
            recipient=self.admin,
            organization=self.org,
            notification_type="system",
            title="Test",
            dedupe_key="dup-1",
        )
        self.assertEqual(n1.pk, n2.pk)
        self.assertEqual(InAppNotification.objects.filter(recipient=self.admin, dedupe_key="dup-1").count(), 1)

    def test_mark_read_and_unread_count(self):
        from apps.core.notifications.queries import unread_count
        from apps.crm.lifecycle import mark_notification_read

        note = notify(recipient=self.admin, organization=self.org, notification_type="system", title="Hi")
        self.assertEqual(unread_count(self.admin), 1)
        mark_notification_read(user=self.admin, notification_id=note.pk)
        self.assertEqual(unread_count(self.admin), 0)

    def test_cross_user_notification_access_denied(self):
        note = notify(recipient=self.admin, organization=self.org, notification_type="system", title="Private")
        client = Client()
        client.force_login(self.other)
        response = client.get(reverse("admin_portal:notification_detail", args=[note.pk]))
        self.assertIn(response.status_code, (302, 404))

    def test_email_on_commit(self):
        with self.captureOnCommitCallbacks(execute=True):
            notify(
                recipient=self.admin,
                organization=self.org,
                notification_type="system",
                title="Email test",
                send_email=True,
                email_template="generic_notification",
            )
        self.assertEqual(len(mail.outbox), 1)

    def test_retry_failed_email(self):
        note = notify(
            recipient=self.admin,
            organization=self.org,
            notification_type="system",
            title="Retry",
            send_email=True,
            email_template="generic_notification",
        )
        note.email_status = "failed"
        note.save()
        self.assertTrue(retry_notification_email(note.pk))