"""In-app demo reminders and auto-approval. Sends no email or WhatsApp."""

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.core.models import InAppNotification, NotificationType
from apps.orders.commercial import transition_lifecycle
from apps.orders.models import Order, OrderLifecycle


class Command(BaseCommand):
    help = "Run demo-safe brief reminders, auto-approval, and upsell follow-ups."

    def handle(self, *args, **options):
        now = timezone.now()
        today = timezone.localdate()
        reminders = 0
        for order in Order.objects.filter(lifecycle_stage=OrderLifecycle.PAID, is_demo=True):
            age_hours = (now - order.created_at).total_seconds() / 3600
            for hours in (24, 72):
                if age_hours >= hours:
                    _, created = InAppNotification.objects.get_or_create(
                        recipient=order.client.user,
                        dedupe_key=f"brief-{hours}-{order.public_id}",
                        defaults={
                            "organization": order.organization,
                            "workspace": InAppNotification.Workspace.CLIENT,
                            "notification_type": NotificationType.ORDER,
                            "title": f"Brief reminder ({hours}h)",
                            "message": f"Please submit the brief for {order.public_id}. Demo reminder only.",
                            "related_public_id": order.public_id,
                        },
                    )
                    reminders += int(created)
        approved = 0
        for order in Order.objects.filter(
            lifecycle_stage=OrderLifecycle.DELIVERED,
            is_demo=True,
            auto_approve_on__lte=today,
        ):
            transition_lifecycle(order=order, actor=order.client.user, to_stage=OrderLifecycle.APPROVED, note="auto-approval")
            approved += 1
        followups = Order.objects.filter(lifecycle_stage=OrderLifecycle.APPROVED, is_demo=True, upsell_follow_up_on__lte=today).count()
        self.stdout.write(f"reminders={reminders} auto_approved={approved} upsell_due={followups}")
