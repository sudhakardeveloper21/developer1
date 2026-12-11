"""Persist validated uploads as Attachment records (private storage)."""

from __future__ import annotations

import uuid
from pathlib import Path

from django.core.exceptions import ValidationError
from django.db import transaction

from apps.accounts.access import get_client_profile, get_user_organization, user_can_access_order, user_can_access_task
from apps.accounts.models import UserRole
from apps.core.files.validation import validate_upload
from apps.core.models import Attachment


def _safe_stored_name(original: str) -> str:
    ext = Path(original).suffix.lower()[:16]
    return f"{uuid.uuid4().hex}{ext}"


def user_can_download_attachment(user, attachment: Attachment) -> bool:
    if attachment.deleted_at:
        return False
    org = get_user_organization(user)
    if org is None or attachment.organization_id != org.id:
        return False
    if attachment.owner_user_id:
        if user.pk == attachment.owner_user_id:
            return True
        if user.role in {UserRole.SUPER_ADMIN, UserRole.STUDIO_MANAGER}:
            return True
        return False
    if user.role == UserRole.CLIENT:
        if not attachment.client_visible:
            return False
    if attachment.order_id and user_can_access_order(user, attachment.order):
        return True
    if attachment.task_id and user_can_access_task(user, attachment.task):
        return True
    if attachment.contract_id and user.role in {
        UserRole.SUPER_ADMIN,
        UserRole.STUDIO_MANAGER,
        UserRole.ACCOUNT_MANAGER,
        UserRole.SALES_EXECUTIVE,
    }:
        return True
    return user.role in {UserRole.SUPER_ADMIN, UserRole.STUDIO_MANAGER}


@transaction.atomic
def save_attachment(
    *,
    user,
    file_obj,
    category: str | None = None,
    purpose: str | None = None,
    client_visible: bool = False,
    order=None,
    task=None,
    contract=None,
    owner_user=None,
):
    org = get_user_organization(user)
    if org is None:
        raise ValidationError("Organization not found.")
    if not any([order, task, contract, owner_user]):
        raise ValidationError("Related object is required.")
    if order and not user_can_access_order(user, order):
        raise PermissionError("Not allowed to attach to this order.")
    if task and not user_can_access_task(user, task):
        raise PermissionError("Not allowed to attach to this task.")
    if owner_user and owner_user.pk != user.pk and user.role not in {
        UserRole.SUPER_ADMIN,
        UserRole.STUDIO_MANAGER,
    }:
        raise PermissionError("Cannot upload profile for another user.")

    cat = category
    if purpose == Attachment.Purpose.PROFILE:
        cat = "image"
    kind, content_type = validate_upload(file_obj, category=cat)
    stored = _safe_stored_name(file_obj.name)
    attachment = Attachment(
        organization=org,
        order=order,
        task=task,
        contract=contract,
        owner_user=owner_user,
        purpose=purpose or Attachment.Purpose.TASK,
        category=kind,
        client_visible=client_visible,
        original_filename=Path(file_obj.name).name[:255],
        file_size=file_obj.size,
        content_type=content_type[:128],
        uploaded_by=user,
    )
    attachment.stored_file.save(stored, file_obj, save=False)
    attachment.save()
    return attachment


def read_attachment_bytes(attachment: Attachment) -> bytes:
    attachment.stored_file.open("rb")
    try:
        return attachment.stored_file.read()
    finally:
        attachment.stored_file.close()