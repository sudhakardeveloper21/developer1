"""Post-upload audit + notifications."""

from __future__ import annotations

from django.db import transaction

from apps.core.models import ActivityEvent, ActivityLog, Attachment


def after_attachment_saved(*, user, attachment: Attachment, organization):
    ActivityLog.objects.create(
        organization=organization,
        actor=user,
        event=ActivityEvent.FILE_UPLOADED,
        message=attachment.original_filename[:120],
    )
    if attachment.purpose != Attachment.Purpose.DELIVERABLE or not attachment.client_visible:
        return
    task = attachment.task
    if task is None:
        return

    def _notify():
        from apps.crm.notify_hooks import notify_deliverable_ready

        notify_deliverable_ready(
            task=task,
            organization=organization,
            attachment_name=attachment.original_filename,
        )

    transaction.on_commit(_notify)