"""Remove only fictional demo records created by seed_demo."""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q

from apps.accounts.models import User
from apps.core.management.commands.seed_demo import DEMO_DOMAIN, DEMO_ORG
from apps.core.models import Contract, Lead, Organization, PaymentRecord, Subscription, SubscriptionApplication
from apps.orders.models import Order
from apps.tasks.models import Task


class Command(BaseCommand):
    help = "Delete demo organization records only. Requires --confirm. Supports --dry-run."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true")
        parser.add_argument("--confirm", action="store_true")
        parser.add_argument("--allow", action="store_true")

    def handle(self, *args, **options):
        if not settings.DEBUG and not options["allow"]:
            raise CommandError("Refusing demo reset while DEBUG is off.")
        if not options["dry_run"] and not options["confirm"]:
            raise CommandError("Pass --dry-run or --confirm. This command never flushes the database.")

        org = Organization.objects.filter(name=DEMO_ORG).first()
        users = User.objects.filter(email__endswith=DEMO_DOMAIN)
        leads = Lead.objects.filter(Q(public_id__startswith="DEMO-LED-") | Q(public_id__startswith="DEMO-LEAD-"))
        orders = Order.objects.filter(Q(public_id__startswith="DEMO-ORD-") | Q(public_id__startswith="DEMO-LC-"))
        tasks = Task.objects.filter(Q(public_id__startswith="DEMO-TSK-") | Q(public_id__startswith="DEMO-TASK-"))
        payments = PaymentRecord.objects.filter(public_id__startswith="DEMO-PAY-")
        contracts = Contract.objects.filter(public_id__startswith="DEMO-CON-")
        subscriptions = Subscription.objects.filter(public_id__startswith="DEMO-SUB-")
        applications = SubscriptionApplication.objects.filter(public_id__startswith="DEMO-APP-")
        self.stdout.write(
            f"Demo org: {DEMO_ORG if org else 'missing'}; users={users.count()}; leads={leads.count()}; "
            f"orders={orders.count()}; tasks={tasks.count()}; payments={payments.count()}; "
            f"contracts={contracts.count()}; subscriptions={subscriptions.count()}"
        )
        if options["dry_run"]:
            self.stdout.write("Dry run only. No rows deleted.")
            return
        with transaction.atomic():
            payments.delete()
            contracts.delete()
            applications.delete()
            subscriptions.delete()
            tasks.delete()
            orders.delete()
            leads.delete()
            users.delete()
            if org and not org.orders.exists() and not org.clients.exists():
                org.delete()
        self.stdout.write(self.style.SUCCESS("Demo records removed. Catalogue packages were left in place."))
