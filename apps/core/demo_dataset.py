"""Idempotent demo records for Content Club Demo. Does not touch non-demo emails."""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.core.files.base import ContentFile
from django.utils import timezone

from apps.core.models import (
    Contract,
    InAppNotification,
    Lead,
    LeadStatus,
    NotificationType,
    Package,
    PackageDeliverable,
    PaymentRecord,
    PaymentStatus,
    Subscription,
)
from apps.orders.demo_pdf import build_pdf
from apps.orders.models import CreditLog, Deliverable, Order, OrderLifecycle, OrderStatus, RevisionRequest, TimeLog
from apps.tasks.models import Task, TaskPriority, TaskStatus

STAGES = [
    OrderLifecycle.PAID,
    OrderLifecycle.BRIEF_COMPLETE,
    OrderLifecycle.BRIEF_CHECKED,
    OrderLifecycle.QUEUED,
    OrderLifecycle.IN_PRODUCTION,
    OrderLifecycle.QA,
    OrderLifecycle.DELIVERED,
    OrderLifecycle.APPROVED,
]
LEGACY = {
    "paid": "submitted",
    "brief_complete": "requirements_review",
    "brief_checked": "requirements_review",
    "queued": "assigned",
    "in_production": "production",
    "qa": "quality_review",
    "delivered": "client_review",
    "approved": "completed",
}
SHOOT_LINES = {
    "spark": (5, 1, ["15 AI product and lifestyle images", "One 15-second product video", "1080p video output"]),
    "signature": (7, 2, ["30 images across three scenes", "Two 15-second videos", "One 30-second brand film"]),
    "campaign": (10, 2, ["80 images", "Four ads with three hooks each", "Two brand films", "Scripts and ad copy"]),
}
TASK_TITLES = [
    "Review brand requirements",
    "Verify uploaded assets",
    "Prepare creative direction",
    "Generate product photography",
    "Design Instagram carousel",
    "Produce promotional reel",
    "Edit brand film",
    "Prepare monthly content calendar",
    "Configure AI marketing assistant",
    "Test AI sales agent",
    "Perform quality review",
    "Resolve client feedback",
    "Upload final delivery",
]


def publish_catalog():
    for slug, (days, revisions, lines) in SHOOT_LINES.items():
        package = Package.objects.filter(slug=slug).first()
        if not package:
            continue
        if package.publication_status in {"draft", ""}:
            package.turnaround_days = days
            package.revisions_included = revisions
            package.gst_rate = Decimal("18.00")
            package.publication_status = "published"
            package.homepage_visible = True
            package.status = "active"
            package.short_description = package.description[:255]
            package.save()
        if not package.deliverable_lines.exists():
            for index, text in enumerate(lines):
                PackageDeliverable.objects.create(package=package, text=text, sort_order=index)
    for slug in ("startup_launch", "d2c_growth", "manufacturer_lead_starter"):
        package = Package.objects.filter(slug=slug).first()
        if package and package.publication_status in {"draft", ""}:
            package.is_bundle = True
            package.publication_status = "published"
            package.homepage_visible = True
            package.status = "active"
            package.gst_rate = Decimal("18.00")
            package.save()


def expand(*, org, clients, staff, password_unused=None):
    publish_catalog()
    Order.objects.filter(public_id="DEMO-ORD-COASTAL", lifecycle_stage="").update(
        lifecycle_stage=OrderLifecycle.IN_PRODUCTION,
        is_demo=True,
    )
    spark = Package.objects.filter(slug="spark").first()
    if not spark:
        return
    client_list = list(clients.values())
    producer = staff["producer"]
    qa = staff["qa"]
    orders = []
    for index in range(16):
        stage = STAGES[index // 2]
        client = client_list[index % len(client_list)]
        price = spark.base_price
        gst = (price * Decimal("0.18")).quantize(Decimal("0.01"))
        order, _ = Order.objects.get_or_create(
            public_id=f"DEMO-LC-{index + 1:02d}",
            defaults={
                "title": f"Demo {stage} {index + 1}",
                "organization": org,
                "client": client,
                "service": spark.service,
                "package": spark,
                "package_snapshot_name": spark.name,
                "package_snapshot_price": price,
                "workflow_stage": LEGACY[stage],
                "lifecycle_stage": stage,
                "subtotal": price,
                "gst_amount": gst,
                "total": price + gst,
                "revisions_allowed": spark.revisions_included or 1,
                "turnaround_snapshot": spark.turnaround_days or 5,
                "credit_budget_snapshot": 100,
                "deliverables_snapshot": list(spark.deliverable_lines.values_list("text", flat=True)),
                "order_status": OrderStatus.COMPLETED if stage == OrderLifecycle.APPROVED else OrderStatus.IN_PROGRESS,
                "assigned_producer": producer,
                "is_demo": True,
                "requirements": "DEMO brief. Fictional requirements only.",
            },
        )
        orders.append(order)
        if stage in {OrderLifecycle.DELIVERED, OrderLifecycle.APPROVED} and not order.auto_approve_on:
            order.delivered_at = timezone.now()
            order.auto_approve_on = timezone.localdate() + timedelta(days=7)
            if stage == OrderLifecycle.APPROVED:
                order.approved_at = timezone.now()
                order.upsell_follow_up_on = timezone.localdate() + timedelta(days=14)
            order.save()

    from apps.core.models import SubscriptionApplication

    for index in range(15):
        status = [
            SubscriptionApplication.Status.NEW,
            SubscriptionApplication.Status.UNDER_REVIEW,
            SubscriptionApplication.Status.CONTACTED,
            SubscriptionApplication.Status.APPROVED,
            SubscriptionApplication.Status.ON_HOLD,
        ][index % 5]
        SubscriptionApplication.objects.get_or_create(
            public_id=f"DEMO-APP-{index + 1:02d}",
            defaults={
                "organization": org,
                "full_name": f"Demo applicant {index + 1}",
                "business_name": f"Demo business {index + 1}",
                "email": f"applicant{index + 1}@demo.contentclub.example",
                "whatsapp": "9000000000",
                "industry": "Demo",
                "service": spark.service,
                "package": spark,
                "price_snapshot": spark.base_price,
                "gst_snapshot": (spark.base_price * Decimal("0.18")).quantize(Decimal("0.01")),
                "requirements": "DEMO subscription request.",
                "status": status,
                "confirmation_email_status": "skipped_demo",
            },
        )

    for index in range(15):
        status = [LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.QUALIFIED, LeadStatus.CONVERTED, LeadStatus.LOST][index % 5]
        Lead.objects.get_or_create(
            public_id=f"DEMO-LEAD-{index + 1:02d}",
            defaults={
                "organization": org,
                "name": f"Demo lead {index + 1}",
                "email": f"lead{index + 1}@demo.contentclub.example",
                "company": f"Demo company {index + 1}",
                "source": "demo_seed",
                "status": status,
                "notes": "DEMO lead. Pipeline label stored in notes until extra statuses exist.",
                "assigned_to": staff["sales"].user,
            },
        )

    for index in range(32):
        order = orders[index % len(orders)]
        Task.objects.get_or_create(
            public_id=f"DEMO-TASK-{index + 1:02d}",
            defaults={
                "organization": org,
                "order": order,
                "client": order.client,
                "assigned_employee": producer if index % 2 == 0 else qa,
                "title": TASK_TITLES[index % len(TASK_TITLES)],
                "service": order.service,
                "description": "DEMO task linked to a demo order.",
                "priority": TaskPriority.HIGH if index % 3 == 0 else TaskPriority.MEDIUM,
                "status": TaskStatus.IN_PRODUCTION,
                "expected_delivery_date": timezone.localdate() + timedelta(days=3),
                "created_by": staff["studio"].user,
            },
        )

    for index, order in enumerate(orders):
        PaymentRecord.objects.get_or_create(
            public_id=f"DEMO-PAY-{index + 1:02d}",
            defaults={
                "organization": org,
                "order": order,
                "client": order.client,
                "base_amount": order.subtotal,
                "gst_amount": order.gst_amount,
                "amount": order.total,
                "amount_received": order.total,
                "is_demo": True,
                "status": PaymentStatus.RECORDED,
                "method": "demo_simulator",
                "reference": f"DEMO-TXN-{index + 1:02d}",
                "recorded_at": timezone.now(),
                "notes": "DEMO payment. Not a live gateway transaction.",
                "created_by": staff["sales"].user,
            },
        )
    for index, status in enumerate((PaymentStatus.PENDING, PaymentStatus.FAILED, PaymentStatus.PENDING, PaymentStatus.REFUNDED)):
        client = client_list[index % len(client_list)]
        PaymentRecord.objects.get_or_create(
            public_id=f"DEMO-PAY-X{index + 1}",
            defaults={
                "organization": org,
                "order": None,
                "client": client,
                "base_amount": Decimal("12999"),
                "gst_amount": Decimal("2339.82"),
                "amount": Decimal("15338.82"),
                "is_demo": True,
                "status": status,
                "method": "demo_simulator",
                "reference": f"DEMO-ATTEMPT-{index + 1}",
                "notes": "DEMO attempt. Did not create a paid order.",
                "created_by": staff["sales"].user,
            },
        )

    titles = [
        "Master Service Agreement",
        "Statement of Work",
        "Brand Shoot Agreement",
        "Creative Subscription Agreement",
        "AI Agent Setup Agreement",
        "NDA",
        "Service Terms",
        "Project Acceptance Document",
        "Renewal Agreement",
        "Client Consent Document",
    ]
    for index, title in enumerate(titles):
        client = client_list[index % len(client_list)]
        contract, created = Contract.objects.get_or_create(
            public_id=f"DEMO-CON-{index + 1:02d}",
            defaults={
                "organization": org,
                "client": client,
                "order": orders[index],
                "title": title,
                "category": title,
                "version": 1,
                "document_status": "sent",
                "status": "active",
                "notes": "DEMO — NOT LEGALLY BINDING",
                "created_by": staff["account"].user,
            },
        )
        if created or not contract.document_file:
            contract.document_file.save(
                f"{contract.public_id}.pdf",
                ContentFile(build_pdf(["DEMO — NOT LEGALLY BINDING", title, client.company_name, "Fictional demonstration document."])),
                save=True,
            )

    for index in range(20):
        order = orders[index % len(orders)]
        released = order.lifecycle_stage in {OrderLifecycle.DELIVERED, OrderLifecycle.APPROVED}
        row, created = Deliverable.objects.get_or_create(
            public_id=f"DEMO-DEL-{index + 1:02d}",
            defaults={
                "order": order,
                "title": f"Demo deliverable {index + 1}",
                "version": 1,
                "release_status": Deliverable.Release.RELEASED if released else Deliverable.Release.DRAFT,
                "client_visible": released,
                "uploaded_by": producer.user,
            },
        )
        if created or not row.stored_file:
            row.stored_file.save(
                f"{row.public_id}.pdf",
                ContentFile(build_pdf(["DEMO SAMPLE FILE", row.title, order.public_id, "Not client work."])),
                save=True,
            )

    for index, slug in enumerate(("creative_lite", "creative_growth", "creative_pro", "spark", "signature")):
        package = Package.objects.filter(slug=slug).first() or spark
        Subscription.objects.get_or_create(
            public_id=f"DEMO-SUB-{index + 1}",
            defaults={
                "organization": org,
                "client": client_list[index],
                "package": package,
                "status": "active",
                "start_date": timezone.localdate(),
                "period_start": timezone.localdate(),
                "period_end": timezone.localdate() + timedelta(days=30),
                "renewal_date": timezone.localdate() + timedelta(days=30),
                "monthly_pieces": 24 if slug == "creative_growth" else 12,
                "calendar_status": "draft",
                "pricing_note": "DEMO editable value. Not an approved commercial term unless listed in the verified catalogue.",
                "is_demo": True,
            },
        )

    delivered = [order for order in orders if order.lifecycle_stage == OrderLifecycle.DELIVERED]
    for index in range(5):
        order = delivered[index % len(delivered)] if delivered else orders[0]
        deliverable = Deliverable.objects.filter(order=order).first()
        if deliverable:
            RevisionRequest.objects.get_or_create(
                order=order,
                deliverable=deliverable,
                feedback=f"DEMO revision note {index + 1}",
                defaults={"requested_by": order.client.user},
            )

    recipients = [profile.user for profile in client_list] + [profile.user for profile in staff.values()]
    for index in range(25):
        user = recipients[index % len(recipients)]
        InAppNotification.objects.get_or_create(
            recipient=user,
            dedupe_key=f"demo-note-{index + 1:02d}",
            defaults={
                "organization": org,
                "workspace": InAppNotification.Workspace.CLIENT if user.role == "client" else InAppNotification.Workspace.EMPLOYEE,
                "notification_type": NotificationType.ORDER,
                "title": f"Demo notification {index + 1}",
                "message": "In-app demo notice. No email or WhatsApp was sent.",
                "related_public_id": orders[index % len(orders)].public_id,
            },
        )

    for index in range(30):
        order = orders[index % len(orders)]
        TimeLog.objects.get_or_create(
            order=order,
            employee=producer,
            minutes=30 + index,
            note=f"DEMO time {index + 1}",
        )
        CreditLog.objects.get_or_create(
            order=order,
            credits=4 + (index % 5),
            note=f"DEMO credits {index + 1}",
            defaults={"employee": producer},
        )
