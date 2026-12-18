from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.test import Client, override_settings
from django.urls import reverse

from apps.accounts.models import AccountStatus, AdministratorProfile, ClientProfile, EmployeeProfile, UserRole
from apps.core.models import Contract, Organization, Package, Service
from apps.orders.commercial import request_revision, transition_lifecycle
from apps.orders.demo_payment import money, simulate_payment
from apps.orders.models import Deliverable, Order, OrderLifecycle
from tests.base import SafePostgresTestCase

User = get_user_model()


class DemoPhase2Tests(SafePostgresTestCase):
    def setUp(self):
        self.org = Organization.objects.create(name="Phase2 Org", status="active")
        self.admin = User.objects.create_user(
            email="phase2-admin@test.invalid",
            password="Phase-1!",
            role=UserRole.SUPER_ADMIN,
            account_status=AccountStatus.ACTIVE,
            is_superuser=True,
        )
        AdministratorProfile.objects.create(user=self.admin, organization=self.org)
        self.producer = User.objects.create_user(
            email="phase2-producer@test.invalid",
            password="Phase-1!",
            role=UserRole.PRODUCER,
            account_status=AccountStatus.ACTIVE,
        )
        self.producer_profile = EmployeeProfile.objects.create(
            user=self.producer, organization=self.org, public_id="EMP-P2"
        )
        self.qa = User.objects.create_user(
            email="phase2-qa@test.invalid",
            password="Phase-1!",
            role=UserRole.QUALITY_ANALYST,
            account_status=AccountStatus.ACTIVE,
        )
        EmployeeProfile.objects.create(user=self.qa, organization=self.org, public_id="EMP-QA2")
        self.client_user = User.objects.create_user(
            email="phase2-client@test.invalid",
            password="Phase-1!",
            role=UserRole.CLIENT,
            account_status=AccountStatus.ACTIVE,
        )
        self.client_profile = ClientProfile.objects.create(
            user=self.client_user, organization=self.org, public_id="CLT-P2", company_name="Phase Client"
        )
        self.other_user = User.objects.create_user(
            email="phase2-other@test.invalid",
            password="Phase-1!",
            role=UserRole.CLIENT,
            account_status=AccountStatus.ACTIVE,
        )
        self.other_profile = ClientProfile.objects.create(
            user=self.other_user, organization=self.org, public_id="CLT-P2B", company_name="Other Client"
        )
        self.service = Service.objects.create(slug="ai-brand-shoots", name="AI Brand Shoots", status="active")
        self.package = Package.objects.create(
            service=self.service,
            slug="demo-spark-test",
            name="Demo Spark Test",
            description="Test package",
            base_price=Decimal("12999.00"),
            status="active",
            publication_status="published",
            homepage_visible=True,
            turnaround_days=5,
            revisions_included=1,
        )

    def test_homepage_uses_published_price_and_hides_unpublished(self):
        browser = Client()
        response = browser.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "12,999")
        self.package.base_price = Decimal("14000.00")
        self.package.save(update_fields=["base_price"])
        response = browser.get("/")
        self.assertContains(response, "14,000")
        self.package.homepage_visible = False
        self.package.save(update_fields=["homepage_visible"])
        response = browser.get("/")
        self.assertNotContains(response, "Demo Spark Test")

    def test_producer_cannot_change_package_price(self):
        browser = Client()
        browser.force_login(self.producer)
        response = browser.post(
            reverse("admin_portal:action_update_package", args=[self.package.slug]),
            {"name": "Hacked", "base_price": "1"},
        )
        self.assertIn(response.status_code, {302, 403})
        self.package.refresh_from_db()
        self.assertEqual(self.package.base_price, Decimal("12999.00"))

    def test_admin_can_update_package_price(self):
        browser = Client()
        browser.force_login(self.admin)
        response = browser.post(
            reverse("admin_portal:action_update_package", args=[self.package.slug]),
            {
                "name": "Demo Spark Test",
                "base_price": "15000",
                "status": "active",
                "publication_status": "published",
                "homepage_visible": "on",
                "gst_rate": "18",
                "deliverables": "15 images",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.package.refresh_from_db()
        self.assertEqual(self.package.base_price, Decimal("15000"))

    def test_order_snapshot_survives_package_price_change(self):
        order = Order.objects.create(
            public_id="ORD-P2-SNAP",
            organization=self.org,
            client=self.client_profile,
            service=self.service,
            package=self.package,
            package_snapshot_name=self.package.name,
            package_snapshot_price=self.package.base_price,
            subtotal=self.package.base_price,
            total=self.package.base_price,
            lifecycle_stage=OrderLifecycle.PAID,
            assigned_producer=self.producer_profile,
        )
        self.package.base_price = Decimal("19999")
        self.package.save(update_fields=["base_price"])
        order.refresh_from_db()
        self.assertEqual(order.package_snapshot_price, Decimal("12999.00"))

    def test_gst_uses_decimal(self):
        base, gst, total = money(Decimal("12999"), Decimal("18"))
        self.assertEqual(gst, Decimal("2339.82"))
        self.assertEqual(total, Decimal("15338.82"))

    def test_failed_demo_payment_does_not_mark_paid(self):
        order = Order.objects.create(
            public_id="ORD-P2-PAY",
            organization=self.org,
            client=self.client_profile,
            service=self.service,
            package=self.package,
            package_snapshot_price=self.package.base_price,
            subtotal=self.package.base_price,
            total=self.package.base_price,
            lifecycle_stage="",
        )
        simulate_payment(order=order, actor=self.admin, outcome="failed", reference="DEMO-FAIL-1")
        order.refresh_from_db()
        self.assertEqual(order.lifecycle_stage, "")

    @override_settings(DEBUG=False, DEMO_PAYMENT_SIMULATION=False)
    def test_demo_payment_disabled_when_debug_off(self):
        order = Order.objects.create(
            public_id="ORD-P2-OFF",
            organization=self.org,
            client=self.client_profile,
            service=self.service,
            package=self.package,
            package_snapshot_price=self.package.base_price,
        )
        with self.assertRaises(Exception):
            simulate_payment(order=order, actor=self.admin, outcome="success", reference="DEMO-OK-1")

    def test_producer_cannot_release_own_work(self):
        order = Order.objects.create(
            public_id="ORD-P2-QA",
            organization=self.org,
            client=self.client_profile,
            service=self.service,
            package=self.package,
            lifecycle_stage=OrderLifecycle.QA,
            workflow_stage="quality_review",
            assigned_producer=self.producer_profile,
        )
        self.producer.role = UserRole.QUALITY_ANALYST
        with self.assertRaises(PermissionError):
            transition_lifecycle(order=order, actor=self.producer, to_stage=OrderLifecycle.DELIVERED)

    def test_revision_limit_requests_extra_purchase(self):
        order = Order.objects.create(
            public_id="ORD-P2-REV",
            organization=self.org,
            client=self.client_profile,
            service=self.service,
            package=self.package,
            lifecycle_stage=OrderLifecycle.DELIVERED,
            workflow_stage="client_review",
            revisions_allowed=1,
            revisions_used=1,
        )
        deliverable = Deliverable.objects.create(
            public_id="DEL-P2-1",
            order=order,
            title="Draft",
            release_status=Deliverable.Release.RELEASED,
            client_visible=True,
        )
        deliverable.stored_file.save("d.pdf", ContentFile(b"%PDF-1.4"), save=True)
        revision = request_revision(order=order, deliverable=deliverable, actor=self.client_user, feedback="Please change the crop")
        self.assertTrue(revision.extra_purchase_requested)
        order.refresh_from_db()
        self.assertEqual(order.lifecycle_stage, OrderLifecycle.DELIVERED)

    def test_client_cannot_download_another_clients_contract(self):
        contract = Contract.objects.create(
            public_id="CON-P2-1",
            organization=self.org,
            client=self.client_profile,
            title="Demo MSA",
        )
        contract.document_file.save("c.pdf", ContentFile(b"%PDF-1.4 demo"), save=True)
        browser = Client()
        browser.force_login(self.other_user)
        response = browser.get(reverse("client_portal:download_contract", args=[contract.public_id]))
        self.assertEqual(response.status_code, 403)
        browser.force_login(self.client_user)
        response = browser.get(reverse("client_portal:download_contract", args=[contract.public_id]))
        self.assertEqual(response.status_code, 200)
