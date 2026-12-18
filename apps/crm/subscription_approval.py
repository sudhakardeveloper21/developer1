"""Approve a subscription request and invite the client. Payment is not required."""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.accounts.invitation import create_invitation, send_invitation_email
from apps.accounts.models import AccountInvitation, AccountStatus, ClientProfile, User, UserRole
from apps.core.models import ActivityEvent, ActivityLog, PaymentRecord, PaymentStatus, Subscription, SubscriptionApplication
import uuid
from apps.storefront.subscription_apply import fictional_email


@transaction.atomic
def approve_application(*, application: SubscriptionApplication, actor, validity_days: int = 30) -> dict:
    application = SubscriptionApplication.objects.select_for_update().select_related("package", "organization").get(pk=application.pk)
    if application.status in {SubscriptionApplication.Status.REJECTED, SubscriptionApplication.Status.ACTIVATED}:
        raise ValueError("This application cannot be approved.")
    email = application.email.lower()
    existing = User.objects.filter(email__iexact=email).first()
    if existing and existing.role != UserRole.CLIENT:
        raise ValueError("This email belongs to an employee or administrator and cannot become a client account.")

    org = application.organization
    created_user = False
    if existing:
        profile = ClientProfile.objects.filter(user=existing).first()
        if profile is None:
            raise ValueError("This email already has an account that is not a client.")
        user = existing
    else:
        parts = application.full_name.split(" ", 1)
        user = User.objects.create_user(
            email=email,
            password=None,
            first_name=parts[0][:150],
            last_name=(parts[1] if len(parts) > 1 else "")[:150],
            phone=application.whatsapp,
            role=UserRole.CLIENT,
            account_status=AccountStatus.PENDING,
            is_active=False,
        )
        user.set_unusable_password()
        user.save(update_fields=["password"])
        profile = ClientProfile.objects.create(
            user=user,
            organization=org,
            public_id=f"CLT-{uuid.uuid4().hex[:10].upper()}",
            company_name=application.business_name or application.full_name,
            industry=application.industry,
        )
        created_user = True

    package = application.package
    today = timezone.localdate()
    subscription = Subscription.objects.create(
        public_id=f"SUB-{uuid.uuid4().hex[:10].upper()}",
        organization=org,
        client=profile,
        package=package,
        status="active" if user.account_status == AccountStatus.ACTIVE else "pending",
        start_date=today,
        period_start=today,
        period_end=today + timedelta(days=validity_days),
        renewal_date=today + timedelta(days=validity_days),
        agreed_price=application.price_snapshot,
        gst_amount=application.gst_snapshot,
        billing_interval=package.billing_interval or package.billing_type,
        package_snapshot_name=package.name,
        deliverables_snapshot=list(package.deliverable_lines.values_list("text", flat=True)),
        task_allowance=package.task_allowance,
        order_allowance=package.order_allowance,
        payment_status="pending",
        is_demo=fictional_email(email),
        pricing_note="Agreed price snapshot. Later package edits do not change this subscription.",
    )
    PaymentRecord.objects.create(
        public_id=f"PAY-{uuid.uuid4().hex[:10].upper()}",
        organization=org,
        client=profile,
        subscription=subscription,
        base_amount=application.price_snapshot,
        gst_amount=application.gst_snapshot,
        amount=application.price_snapshot + application.gst_snapshot,
        status=PaymentStatus.PENDING,
        method="",
        notes="Manual payment. Account activation does not depend on payment.",
        created_by=actor,
        is_demo=fictional_email(email),
    )
    application.client = profile
    application.subscription = subscription
    application.status = SubscriptionApplication.Status.APPROVED
    application.save(update_fields=["client", "subscription", "status", "updated_at"])
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.CLIENT_CREATED,
        message=application.public_id,
    )
    invitation = None
    if created_user or user.account_status != AccountStatus.ACTIVE:
        invitation = create_invitation(user=user, invited_by=actor, purpose=AccountInvitation.Purpose.CLIENT)
    return {"application": application, "user": user, "invitation": invitation, "created_user": created_user}


def send_activation(application: SubscriptionApplication, invitation) -> str:
    """Send or, for fictional addresses, return the activation path without SMTP."""
    from django.conf import settings
    from django.urls import reverse

    path = reverse("accounts:activate_account", kwargs={"token": invitation.token})
    link = f"{settings.APP_URL.rstrip('/')}{path}"
    if fictional_email(application.email):
        application.status = SubscriptionApplication.Status.ACTIVATION_SENT
        application.save(update_fields=["status", "updated_at"])
        return link
    sent = send_invitation_email(invitation)
    if sent:
        application.status = SubscriptionApplication.Status.ACTIVATION_SENT
        application.save(update_fields=["status", "updated_at"])
    return link if sent else ""
