"""Idempotent seed of the approved Content Club public catalog."""

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.core.models import Package, Service
from apps.storefront.verified_catalog import (
    AI_AGENT_PACKAGES,
    BRAND_SHOOT_PACKAGES,
    BUNDLES,
    CREATIVE_SUBSCRIPTION_PACKAGES,
)


class Command(BaseCommand):
    help = "Create or update the approved 10-package Content Club catalog."

    @transaction.atomic
    def handle(self, *args, **options):
        shoots, _ = Service.objects.update_or_create(
            slug="ai-brand-shoots",
            defaults={"name": "AI Brand Shoots", "description": "Fixed-price AI product and campaign production.", "status": "active", "sort_order": 1},
        )
        subs, _ = Service.objects.update_or_create(
            slug="creative-subscriptions",
            defaults={"name": "Creative Subscriptions", "description": "Monthly creative packs. Standalone price confirmed on enquiry.", "status": "active", "sort_order": 2},
        )
        agents, _ = Service.objects.update_or_create(
            slug="ai-agent-setups",
            defaults={"name": "AI Agent Setups", "description": "Marketing and lead agent setups. Price confirmed on enquiry.", "status": "active", "sort_order": 3},
        )
        bundles, _ = Service.objects.update_or_create(
            slug="launch-bundles",
            defaults={"name": "Launch Bundles", "description": "Combined shoot, subscription and agent bundles.", "status": "active", "sort_order": 4},
        )

        for idx, pkg in enumerate(BRAND_SHOOT_PACKAGES):
            Package.objects.update_or_create(
                service=shoots,
                slug=pkg["code"],
                defaults={
                    "name": pkg["name"],
                    "description": pkg["summary"],
                    "base_price": pkg["price_ex_gst_inr"],
                    "status": "active",
                    "sort_order": idx,
                },
            )
        for idx, pkg in enumerate(CREATIVE_SUBSCRIPTION_PACKAGES):
            Package.objects.update_or_create(
                service=subs,
                slug=pkg["code"],
                defaults={
                    "name": pkg["name"],
                    "description": pkg["context"] + " Standalone price is not published.",
                    "base_price": Decimal("0"),
                    "status": "inactive",
                    "sort_order": idx,
                },
            )
        for idx, pkg in enumerate(AI_AGENT_PACKAGES):
            Package.objects.update_or_create(
                service=agents,
                slug=pkg["code"],
                defaults={
                    "name": pkg["name"],
                    "description": pkg["context"] + " Setup price is not published.",
                    "base_price": Decimal("0"),
                    "status": "inactive",
                    "sort_order": idx,
                },
            )
        for idx, pkg in enumerate(BUNDLES):
            Package.objects.update_or_create(
                service=bundles,
                slug=pkg["code"],
                defaults={
                    "name": pkg["name"],
                    "description": pkg["description"],
                    "base_price": pkg["price_ex_gst_inr"],
                    "status": "active",
                    "sort_order": idx,
                },
            )
        self.stdout.write(self.style.SUCCESS(f"Approved catalog ready. Packages: {Package.objects.count()}"))
