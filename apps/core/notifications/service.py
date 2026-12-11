"""Central notification service (in-app + optional email after commit)."""

from __future__ import annotations

import logging
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.routing import workspace_for_role
from apps.core.email import EmailService
from apps.core.models import EmailDeliveryState, InAppNotification, NotificationType

logger = logging.getLogger("apps.core.notifications")

_EMAIL_TEMPLATE_MAP = {
    NotificationType.INVITATION: "account_invitation",
    NotificationType.ACCOUNT: "account_status",
    NotificationType.ORDER: "order_update",
    NotificationType.TASK: "task_update",
    NotificationType.DELIVERABLE: "deliverable_ready",
    NotificationType.PAYMENT: "payment_update",
}


@transaction.atomic
def notify(
    *,
    recipient,
    organization,
    notification_type: str,
    title: str,
    message: str = "",
    action_url: str = "",
    related_public_id: str = "",
    dedupe_key: str = "",
    send_email: bool = False,
    email_template: str | None = None,
    email_subject: str | None = None,
    email_context: dict[str, Any] | None = None,
) -> InAppNotification | None:
    if dedupe_key:
        existing = InAppNotification.objects.filter(recipient=recipient, dedupe_key=dedupe_key).first()
        if existing:
            return existing

    workspace = workspace_for_role(getattr(recipient, "role", "")) or InAppNotification.Workspace.ADMIN
    note = InAppNotification.objects.create(
        organization=organization,
        recipient=recipient,
        workspace=workspace,
        notification_type=notification_type,
        title=title[:255],
        message=message,
        action_url=action_url[:512],
        related_public_id=related_public_id[:64],
        dedupe_key=dedupe_key[:128],
        email_status=EmailDeliveryState.QUEUED if send_email else EmailDeliveryState.SKIPPED,
    )

    if send_email:
        tpl = email_template or _EMAIL_TEMPLATE_MAP.get(notification_type, "generic_notification")
        subj = email_subject or title
        ctx = {
            "first_name": recipient.first_name or recipient.email,
            "title": title,
            "message": message,
            "action_url": action_url or settings.APP_URL,
            "related_id": related_public_id,
            **(email_context or {}),
        }

        def _deliver():
            try:
                result = EmailService().send_template_email(
                    template_base=tpl,
                    subject=subj,
                    to=recipient.email,
                    context=ctx,
                    raise_on_failure=False,
                )
                note.email_sent_at = timezone.now()
                if result.success:
                    note.email_status = EmailDeliveryState.ACCEPTED
                    note.email_error = ""
                else:
                    note.email_status = EmailDeliveryState.FAILED
                    note.email_error = (result.error_message or "send failed")[:255]
                note.save(update_fields=["email_status", "email_error", "email_sent_at"])
            except Exception as exc:
                logger.exception("notification email failed")
                note.email_status = EmailDeliveryState.FAILED
                note.email_error = str(exc)[:255]
                note.save(update_fields=["email_status", "email_error"])

        transaction.on_commit(_deliver)

    return note


def retry_notification_email(note_id) -> bool:
    note = InAppNotification.objects.select_related("recipient", "organization").get(pk=note_id)
    if note.email_status not in {EmailDeliveryState.FAILED, EmailDeliveryState.QUEUED}:
        return False
    tpl = _EMAIL_TEMPLATE_MAP.get(note.notification_type, "generic_notification")
    result = EmailService().send_template_email(
        template_base=tpl,
        subject=note.title,
        to=note.recipient.email,
        context={
            "first_name": note.recipient.first_name or note.recipient.email,
            "title": note.title,
            "message": note.message,
            "action_url": note.action_url or settings.APP_URL,
            "related_id": note.related_public_id,
        },
        raise_on_failure=False,
    )
    note.email_sent_at = timezone.now()
    note.email_status = EmailDeliveryState.ACCEPTED if result.success else EmailDeliveryState.FAILED
    note.email_error = "" if result.success else (result.error_message or "")[:255]
    note.save(update_fields=["email_status", "email_error", "email_sent_at"])
    return result.success