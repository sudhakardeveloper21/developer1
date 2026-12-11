from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect
from django.urls import reverse
from django.views.decorators.http import require_POST

from apps.accounts.access import get_user_organization, user_can_access_task
from apps.core.files.post_upload import after_attachment_saved
from apps.core.files.service import save_attachment
from apps.core.models import Attachment
from apps.crm import lifecycle
from apps.crm import portal_data as pdata


@require_POST
@login_required
def upload_task_attachment(request, task_id):
    record = pdata.task_by_public_id(request.user, task_id)
    if not record:
        from django.http import Http404

        raise Http404()
    from apps.tasks.models import Task

    task = Task.objects.select_related("order").filter(public_id=task_id).first()
    if task is None or not user_can_access_task(request.user, task):
        from django.http import Http404

        raise Http404()
    uploaded = request.FILES.get("file")
    if not uploaded:
        messages.error(request, "No file selected.")
        return redirect(reverse("employee_portal:task_detail", args=[task_id]))
    try:
        purpose = request.POST.get("purpose") or Attachment.Purpose.PRODUCTION
        client_visible = request.POST.get("client_visible") == "1"
        attachment = save_attachment(
            user=request.user,
            file_obj=uploaded,
            task=task,
            order=task.order,
            purpose=purpose,
            client_visible=client_visible,
        )
        after_attachment_saved(
            user=request.user,
            attachment=attachment,
            organization=get_user_organization(request.user),
        )
        messages.success(request, "File uploaded.")
    except Exception as exc:
        messages.error(request, str(exc))
    return redirect(reverse("employee_portal:task_detail", args=[task_id]))


@require_POST
@login_required
def mark_all_notifications_read(request):
    lifecycle.mark_all_notifications_read(user=request.user)
    messages.success(request, "All notifications marked as read.")
    return redirect(reverse("employee_portal:notifications"))