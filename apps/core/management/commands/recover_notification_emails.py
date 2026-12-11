"""Retry queued/failed notification emails (authorized ops / cron)."""

from django.core.management.base import BaseCommand

from apps.core.models import EmailDeliveryState, InAppNotification
from apps.core.notifications.service import retry_notification_email


class Command(BaseCommand):
    help = "Retry notification emails stuck in queued or failed state."

    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=50)

    def handle(self, *args, **options):
        limit = options["limit"]
        qs = InAppNotification.objects.filter(
            email_status__in=[EmailDeliveryState.QUEUED, EmailDeliveryState.FAILED]
        ).order_by("created_at")[:limit]
        ok = 0
        for note in qs:
            if retry_notification_email(note.pk):
                ok += 1
        self.stdout.write(self.style.SUCCESS(f"Retried {qs.count()} notifications; {ok} accepted by SMTP backend."))