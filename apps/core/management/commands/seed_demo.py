"""Idempotent fictional demo organization, people, catalogue rows and one sample order.

Does not email, charge, or alter users outside @demo.contentclub.example.
"""

from __future__ import annotations

import secrets
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import (
    AccountStatus,
    ClientProfile,
    EmployeeProfile,
    User,
    UserRole,
)
from apps.core.models import Lead, LeadStatus, Organization, Package, Service
from apps.orders.models import Order, OrderPriority, OrderStatus, OrderWorkflowStage
from apps.storefront.verified_catalog import AI_AGENT_PACKAGES, BRAND_SHOOT_PACKAGES, BUNDLES, CREATIVE_SUBSCRIPTION_PACKAGES
from apps.tasks.models import Task, TaskPriority, TaskStatus

DEMO_ORG = "Content Club Demo"
DEMO_DOMAIN = "@demo.contentclub.example"
CREDENTIALS = Path(settings.BASE_DIR) / "demo_credentials.local"


class Command(BaseCommand):
    help = "Create fictional Content Club demo records. Safe to run more than once."

    def add_arguments(self, parser):
        parser.add_argument("--allow", action="store_true", help="Allow when DEBUG is off. Still only writes demo emails.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["allow"]:
            raise CommandError("Refusing demo seed while DEBUG is off. Use --allow only on an authorized database.")

        org, _ = Organization.objects.get_or_create(
            name=DEMO_ORG,
            defaults={"status": "active", "contact_email": f"studio{DEMO_DOMAIN}"},
        )
        services = self._services()
        packages = self._packages(services)
        password = self._password()
        staff = self._staff(org, password)
        clients = self._clients(org, password)
        self._leads(org, staff["sales"].user)
        self._coastal_order(org, clients["coastal"], packages["spark"], staff["producer"].user, staff["producer"])
        from apps.core.demo_dataset import expand

        expand(org=org, clients=clients, staff=staff)
        CREDENTIALS.write_text(
            "DEMO ONLY — do not commit\n"
            f"password={password}\n"
            "Accounts use @demo.contentclub.example\n"
            "Coastal Bakes: coastal@demo.contentclub.example\n",
            encoding="utf-8",
        )
        self.stdout.write(self.style.SUCCESS(f"Demo seed complete for {DEMO_ORG}."))
        self.stdout.write(f"Shared demo password written to {CREDENTIALS.name} (not for Git).")

    def _password(self) -> str:
        if CREDENTIALS.exists():
            for line in CREDENTIALS.read_text(encoding="utf-8").splitlines():
                if line.startswith("password="):
                    return line.split("=", 1)[1].strip()
        return secrets.token_urlsafe(12)

    def _user(self, email, first, last, role, password):
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "first_name": first,
                "last_name": last,
                "role": role,
                "account_status": AccountStatus.ACTIVE,
                "is_active": True,
                "email_verified": True,
            },
        )
        if created:
            user.set_password(password)
            user.save()
        return user

    def _staff(self, org, password):
        specs = [
            ("studio", "Studio", "Manager", UserRole.STUDIO_MANAGER, "Studio", "Studio Manager"),
            ("sales", "Sales", "Executive", UserRole.SALES_EXECUTIVE, "Sales", "Sales Executive"),
            ("account", "Account", "Manager", UserRole.ACCOUNT_MANAGER, "Accounts", "Account Manager"),
            ("producer", "Producer", "One", UserRole.PRODUCER, "Production", "Producer"),
            ("producer2", "Producer", "Two", UserRole.PRODUCER, "Production", "Producer"),
            ("qa", "Quality", "Analyst", UserRole.QUALITY_ANALYST, "Quality", "Quality Analyst"),
        ]
        out = {}
        for key, first, last, role, dept, title in specs:
            email = f"{key}{DEMO_DOMAIN}"
            user = self._user(email, first, last, role, password)
            profile, _ = EmployeeProfile.objects.get_or_create(
                user=user,
                defaults={
                    "organization": org,
                    "public_id": f"DEMO-EMP-{key.upper()}",
                    "department": dept,
                    "designation": title,
                    "employment_status": AccountStatus.ACTIVE,
                },
            )
            out[key] = profile
        return out

    def _clients(self, org, password):
        rows = [
            ("coastal", "Coastal Bakes", "Anita", "Rao", "Food and bakery"),
            ("glow", "Glow Naturals", "Meera", "Shah", "Skincare"),
            ("apex", "Apex Manufacturing", "Vikram", "Iyer", "Manufacturing"),
            ("threads", "Urban Threads", "Kabir", "Menon", "Fashion and D2C"),
            ("green", "GreenLeaf Organics", "Sara", "Nair", "Organic products"),
        ]
        out = {}
        for key, company, first, last, industry in rows:
            email = f"{key}{DEMO_DOMAIN}"
            user = self._user(email, first, last, UserRole.CLIENT, password)
            profile, _ = ClientProfile.objects.get_or_create(
                user=user,
                defaults={
                    "organization": org,
                    "public_id": f"DEMO-CLT-{key.upper()}",
                    "company_name": company,
                    "industry": industry,
                    "city": "Visakhapatnam",
                    "country": "India",
                    "address": "Demo address, not a real premises",
                },
            )
            out[key] = profile
        return out

    def _services(self):
        specs = [
            ("ai-brand-shoots", "AI Brand Shoots", "Fixed-price AI product and campaign production."),
            ("creative-subscriptions", "Creative Subscriptions", "Monthly creative packs. Demo prices are editable and not approved commercial terms unless listed in the verified catalogue."),
            ("ai-agent-setups", "AI Agent Setups", "Agent setups. Standalone prices are demo placeholders until approved."),
            ("launch-bundles", "Launch Bundles", "Combined shoot, subscription and agent bundles."),
        ]
        out = {}
        for idx, (slug, name, description) in enumerate(specs, start=1):
            service, _ = Service.objects.get_or_create(
                slug=slug,
                defaults={"name": name, "description": description, "status": "active", "sort_order": idx},
            )
            out[slug] = service
        return out

    def _packages(self, services):
        created = {}
        mapping = [
            (services["ai-brand-shoots"], BRAND_SHOOT_PACKAGES, "price_ex_gst_inr", "summary"),
            (services["launch-bundles"], BUNDLES, "price_ex_gst_inr", "description"),
        ]
        for service, rows, price_key, text_key in mapping:
            for idx, row in enumerate(rows):
                pkg, _ = Package.objects.get_or_create(
                    service=service,
                    slug=row["code"],
                    defaults={
                        "name": row["name"],
                        "description": row[text_key],
                        "base_price": row[price_key],
                        "status": "active",
                        "sort_order": idx,
                    },
                )
                created[row["code"]] = pkg
        for idx, row in enumerate(CREATIVE_SUBSCRIPTION_PACKAGES):
            price = Decimal("24999") if row["code"] == "creative_growth" else Decimal("0")
            note = row["context"]
            if row["code"] != "creative_growth":
                note += " DEMO placeholder — price not in the approved catalogue."
            else:
                note += " Reference price ₹24,999/month is from the client portal design, stored as an editable demo value."
            Package.objects.get_or_create(
                service=services["creative-subscriptions"],
                slug=row["code"],
                defaults={
                    "name": row["name"],
                    "description": note,
                    "base_price": price,
                    "status": "active" if price else "inactive",
                    "sort_order": idx,
                },
            )
        for idx, row in enumerate(AI_AGENT_PACKAGES):
            Package.objects.get_or_create(
                service=services["ai-agent-setups"],
                slug=row["code"],
                defaults={
                    "name": row["name"],
                    "description": row["context"] + " DEMO — setup price not approved.",
                    "base_price": Decimal("0"),
                    "status": "inactive",
                    "sort_order": idx,
                },
            )
        Package.objects.get_or_create(
            service=services["creative-subscriptions"],
            slug="creative_pro",
            defaults={
                "name": "Creative Pro",
                "description": "DEMO placeholder. Deliverables and price are not approved commercial terms.",
                "base_price": Decimal("0"),
                "status": "inactive",
                "sort_order": 9,
            },
        )
        Package.objects.get_or_create(
            service=services["ai-agent-setups"],
            slug="ai_operations_agent",
            defaults={
                "name": "AI Operations Agent",
                "description": "DEMO placeholder. Not an approved commercial package.",
                "base_price": Decimal("0"),
                "status": "inactive",
                "sort_order": 9,
            },
        )
        Package.objects.get_or_create(
            service=services["ai-agent-setups"],
            slug="care",
            defaults={
                "name": "CARE",
                "description": "DEMO placeholder for AI agent support and maintenance. Price not approved.",
                "base_price": Decimal("0"),
                "status": "inactive",
                "sort_order": 10,
            },
        )
        return created

    def _leads(self, org, sales_user):
        samples = [
            ("DEMO-LED-NEW", "New enquiry", LeadStatus.NEW),
            ("DEMO-LED-CONTACTED", "Contacted bakery", LeadStatus.CONTACTED),
            ("DEMO-LED-QUALIFIED", "Qualified manufacturer", LeadStatus.QUALIFIED),
            ("DEMO-LED-WON", "Won demo", LeadStatus.CONVERTED),
            ("DEMO-LED-LOST", "Not now", LeadStatus.LOST),
        ]
        for public_id, name, status in samples:
            Lead.objects.get_or_create(
                public_id=public_id,
                defaults={
                    "organization": org,
                    "name": name,
                    "email": f"{public_id.lower()}{DEMO_DOMAIN}",
                    "company": name,
                    "source": "demo_seed",
                    "status": status,
                    "notes": "DEMO lead. Documented pipeline stages beyond New/Contacted/Qualified/Converted/Lost are not separate database statuses yet.",
                    "assigned_to": sales_user,
                },
            )

    def _coastal_order(self, org, client, package, actor, producer):
        price = package.base_price
        gst = (price * Decimal("0.18")).quantize(Decimal("0.01"))
        order, created = Order.objects.get_or_create(
            public_id="DEMO-ORD-COASTAL",
            defaults={
                "title": "Brand Shoot · Spark",
                "organization": org,
                "client": client,
                "service": package.service,
                "package": package,
                "package_snapshot_name": package.name,
                "package_snapshot_price": price,
                "workflow_stage": OrderWorkflowStage.PRODUCTION,
                "priority": OrderPriority.MEDIUM,
                "subtotal": price,
                "total": price + gst,
                "order_status": OrderStatus.IN_PROGRESS,
                "created_by": actor,
                "requirements": "DEMO brief. Festive morning kitchen. Not a real customer brief.",
                "expected_delivery_date": timezone.localdate(),
            },
        )
        if created:
            Task.objects.get_or_create(
                public_id="DEMO-TSK-COASTAL-1",
                defaults={
                    "organization": org,
                    "order": order,
                    "client": client,
                    "assigned_employee": producer,
                    "title": "Generate product images",
                    "service": package.service,
                    "description": "DEMO production task for Coastal Bakes.",
                    "priority": TaskPriority.HIGH,
                    "status": TaskStatus.IN_PRODUCTION,
                    "created_by": actor,
                },
            )
