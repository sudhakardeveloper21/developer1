"""Authorized download for private attachments and profile images."""

from django.contrib.auth.decorators import login_required
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404

from apps.accounts.models import User, UserRole
from apps.core.files.service import user_can_download_attachment
from apps.core.models import Attachment


@login_required
def download_attachment(request, attachment_id):
    attachment = get_object_or_404(Attachment, pk=attachment_id, deleted_at__isnull=True)
    if not user_can_download_attachment(request.user, attachment):
        raise Http404()
    if not attachment.stored_file:
        raise Http404()
    response = FileResponse(
        attachment.stored_file.open("rb"),
        as_attachment=True,
        filename=attachment.original_filename,
    )
    if attachment.content_type:
        response["Content-Type"] = attachment.content_type
    return response


@login_required
def profile_image(request, user_id):
    target = get_object_or_404(User, pk=user_id)
    actor = request.user
    allowed = actor.pk == target.pk or actor.role in {UserRole.SUPER_ADMIN, UserRole.STUDIO_MANAGER} or actor.is_superuser
    org_self = getattr(actor, "employee_profile", None) or getattr(actor, "administrator_profile", None)
    if not allowed and hasattr(target, "client_profile") and org_self:
        allowed = target.client_profile.organization_id == org_self.organization_id
    if not allowed:
        raise Http404()
    if not target.profile_image:
        raise Http404()
    response = FileResponse(target.profile_image.open("rb"))
    return response