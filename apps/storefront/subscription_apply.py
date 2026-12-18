"""Public subscription requests. Creates a lead and an application. No payment."""

from __future__ import annotations

import re
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone

from apps.core.email import EmailService
from apps.core.models import (
    ActivityEvent,
    ActivityLog,
    InAppNotification,
    Lead,
    LeadStatus,
    NotificationType,
    Package,
    SubscriptionApplication,
)
from apps.crm.services import _public_id
from apps.storefront.public_enquiry import default_organization

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
OPEN_STATUSES = {
    SubscriptionApplication.Status.NEW,
    SubscriptionApplication.Status.UNDER_REVIEW,
    SubscriptionApplication.Status.CONTACTED,
    SubscriptionApplication.Status.APPROVED,
    SubscriptionApplication.Status.ACTIVATION_SENT,
    SubscriptionApplication.Status.ON_HOLD,
}


def fictional_email(email: str) -> bool:
    email = (email or "").lower()
    return email.endswith("@demo.contentclub.example") or email.endswith(".invalid") or email.endswith("@example.com")


def _money(base: Decimal, rate: Decimal) -> tuple[Decimal, Decimal]:
    base = Decimal(base).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    gst = (base * Decimal(rate) / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return base, gst


@transaction.atomic
def submit_application(*, data: dict) -> SubscriptionApplication:
    org = default_organization()
    if not org:
        raise ValueError("No active organization is configured for subscription requests.")
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    company = (data.get("company") or "").strip()
    code = (data.get("package_code") or "").strip()
    if len(name) < 2:
        raise ValueError("Please enter your full name.")
    if not _EMAIL_RE.match(email):
        raise ValueError("Please enter a valid email address.")
    if not company:
        raise ValueError("Please enter your business name.")
    package = Package.objects.select_related("service").filter(slug=code, archived_at__isnull=True).first()
    if package is None:
        raise ValueError("Please select a package.")
    if SubscriptionApplication.objects.filter(email=email, package=package, status__in=OPEN_STATUSES).exists():
        raise ValueError("A subscription request for this package is already open for this email.")

    price, gst = _money(package.current_price, package.gst_rate)
    lead = Lead.objects.create(
        public_id=_public_id("LED", f"lead-{org.id}"),
        organization=org,
        name=name,
        email=email,
        phone=(data.get("phone") or "").strip()[:32],
        company=company[:255],
        source="content_club_lp",
        status=LeadStatus.NEW,
        notes=f"Subscription request for {package.name} ({package.slug})",
    )
    application = SubscriptionApplication.objects.create(
        public_id=_public_id("APP", f"app-{org.id}"),
        organization=org,
        lead=lead,
        full_name=name,
        business_name=company[:255],
        email=email,
        whatsapp=(data.get("phone") or "").strip()[:32],
        industry=(data.get("industry") or "").strip()[:120],
        website=(data.get("website") or "").strip() or "",
        service=package.service,
        package=package,
        price_snapshot=price,
        gst_snapshot=gst,
        requirements=(data.get("message") or "").strip()[:4000],
        consent_at=timezone.now(),
        status=SubscriptionApplication.Status.NEW,
    )
    ActivityLog.objects.create(
        organization=org,
        event=ActivityEvent.LEAD_CREATED,
        message=application.public_id,
        metadata={"package": package.slug, "email": email},
    )
    admins = org.administrators.select_related("user") if hasattr(org, "administrators") else []
    for admin in admins:
        InAppNotification.objects.get_or_create(
            recipient=admin.user,
            dedupe_key=f"app-{application.public_id}",
            defaults={
                "organization": org,
                "workspace": InAppNotification.Workspace.ADMIN,
                "notification_type": NotificationType.SYSTEM,
                "title": "New subscription request",
                "message": f"{name} requested {package.name}.",
                "related_public_id": application.public_id,
                "action_url": f"/admin-portal/subscription-requests/{application.public_id}/",
            },
        )
    return application


def send_confirmation(application: SubscriptionApplication) -> None:
    if fictional_email(application.email):
        application.confirmation_email_status = "skipped_demo"
        application.save(update_fields=["confirmation_email_status", "updated_at"])
        return
    result = EmailService().send_template_email(
        template_base="subscription_request",
        subject="Subscription Request Received — Content Club",
        to=application.email,
        context={
            "customer_name": application.full_name,
            "package_name": application.package.name,
            "application_id": application.public_id,
        },
        raise_on_failure=False,
    )
    application.confirmation_email_status = "sent" if result.success else "failed"
    application.confirmation_email_error = "" if result.success else (result.error_message or "send failed")[:255]
    application.save(update_fields=["confirmation_email_status", "confirmation_email_error", "updated_at"])
