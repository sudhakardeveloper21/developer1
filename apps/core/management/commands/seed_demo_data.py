"""Idempotent seed for catalog data from V1 mock JSON (not production users)."""

import json
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.core.models import Organization, Package, Service


class Command(BaseCommand):
    help = "Seed organization, services and packages from mock_data (idempotent)."

    def handle(self, *args, **options):
        base = Path(settings.BASE_DIR)
        services_path = base / "mock_data" / "services.json"
        packages_path = base / "mock_data" / "packages.json"
        if not services_path.exists():
            self.stderr.write("mock_data/services.json not found — run generate_mock_data.py first.")
            return

        with transaction.atomic():
            org, created = Organization.objects.get_or_create(
                name="Urban Nexus Demo",
                defaults={"status": "active", "contact_email": "demo@urban-nexus.local"},
            )
            if created:
                self.stdout.write(f"Created organization: {org.name}")

            services_data = json.loads(services_path.read_text(encoding="utf-8"))
            service_map = {}
            for idx, row in enumerate(services_data if isinstance(services_data, list) else services_data.get("services", [])):
                slug = row.get("slug") or row.get("id", f"service-{idx}")
                svc, _ = Service.objects.update_or_create(
                    slug=slug,
                    defaults={
                        "name": row.get("name", slug),
                        "description": row.get("description", ""),
                        "status": "active",
                        "sort_order": idx,
                    },
                )
                service_map[slug] = svc

            if packages_path.exists():
                packages_data = json.loads(packages_path.read_text(encoding="utf-8"))
                pkg_rows = packages_data if isinstance(packages_data, list) else packages_data.get("packages", [])
                for idx, row in enumerate(pkg_rows):
                    service_key = row.get("service_slug") or row.get("service_id", "")
                    svc = service_map.get(service_key) or next(iter(service_map.values()), None)
                    if not svc:
                        continue
                    slug = row.get("slug") or row.get("id", f"pkg-{idx}")
                    Package.objects.update_or_create(
                        service=svc,
                        slug=slug,
                        defaults={
                            "name": row.get("name", slug),
                            "description": row.get("description", ""),
                            "base_price": Decimal(str(row.get("price", row.get("base_price", "0")))),
                            "status": "active",
                            "sort_order": idx,
                        },
                    )

        self.stdout.write(self.style.SUCCESS("Seed complete (catalog only — no demo passwords)."))