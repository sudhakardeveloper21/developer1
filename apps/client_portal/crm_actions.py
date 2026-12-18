from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect
from django.urls import reverse
from django.views.decorators.http import require_POST

from apps.accounts.access import get_client_profile, user_can_access_order
from apps.core.files.post_upload import after_attachment_saved
from apps.core.files.service import save_attachment
from apps.core.models import Attachment
from apps.crm import lifecycle
from apps.orders.models import Order


@require_POST
@login_required
def create_order_request(request):
    from apps.core.models import Subscription
    from apps.crm.services import _public_id
    from apps.orders.models import OrderLifecycle, OrderStatus

    profile = get_client_profile(request.user)
    if profile is None:
        return redirect("accounts:login")
    subscription = Subscription.objects.filter(client=profile, public_id=request.POST.get("subscription_id", "")).select_related("package").first()
    if subscription is None:
        messages.error(request, "Select your assigned package.")
        return redirect("client_portal:orders")
    package = subscription.package
    order = Order.objects.create(
        public_id=f"ORD-{__import__('uuid').uuid4().hex[:10].upper()}",
        title=request.POST.get("title") or package.name,
        organization=profile.organization,
        client=profile,
        service=package.service,
        package=package,
        package_snapshot_name=subscription.package_snapshot_name or package.name,
        package_snapshot_price=subscription.agreed_price or package.current_price,
        requirements=request.POST.get("requirements", ""),
        lifecycle_stage=OrderLifecycle.REQUESTED,
        order_status=OrderStatus.PENDING,
        subtotal=subscription.agreed_price or package.current_price,
        total=(subscription.agreed_price or package.current_price) + (subscription.gst_amount or 0),
        created_by=request.user,
    )
    messages.success(request, f"Order request {order.public_id} submitted for admin review. No payment was taken.")
    return redirect("client_portal:orders")


@require_POST
@login_required
def create_task(request):
    try:
        lifecycle.create_client_submitted_task(
            actor=request.user,
            order_public_id=request.POST.get("order_id", ""),
            title=request.POST.get("title", ""),
            description=request.POST.get("description", ""),
            priority=request.POST.get("priority", "medium"),
            content_type=request.POST.get("content_type", ""),
        )
        messages.success(request, "Task submitted successfully.")
    except Exception as exc:
        messages.error(request, str(exc))
    return redirect(reverse("client_portal:tasks"))


@require_POST
@login_required
def client_task_approve(request, task_id):
    try:
        lifecycle.client_task_review_action(actor=request.user, task_public_id=task_id, action="approve")
        messages.success(request, "Deliverable approved.")
    except Exception as exc:
        messages.error(request, str(exc))
    return redirect(reverse("client_portal:task_detail", args=[task_id]))


@require_POST
@login_required
def client_task_revision(request, task_id):
    try:
        lifecycle.client_task_review_action(
            actor=request.user,
            task_public_id=task_id,
            action="revision",
            note=request.POST.get("note", ""),
        )
        messages.success(request, "Revision request sent.")
    except Exception as exc:
        messages.error(request, str(exc))
    return redirect(reverse("client_portal:task_detail", args=[task_id]))


@require_POST
@login_required
def upload_order_requirement(request, order_id):
    profile = get_client_profile(request.user)
    if profile is None:
        return redirect("accounts:login")
    order = Order.objects.filter(client=profile, public_id=order_id).first()
    if order is None or not user_can_access_order(request.user, order):
        from django.http import Http404

        raise Http404()
    uploaded = request.FILES.get("file")
    if not uploaded:
        messages.error(request, "No file selected.")
        return redirect(reverse("client_portal:order_detail", args=[order_id]))
    try:
        attachment = save_attachment(
            user=request.user,
            file_obj=uploaded,
            order=order,
            purpose=Attachment.Purpose.CLIENT_REQUIREMENT,
            client_visible=True,
        )
        after_attachment_saved(
            user=request.user,
            attachment=attachment,
            organization=profile.organization,
        )
        messages.success(request, "Requirement uploaded.")
    except Exception as exc:
        messages.error(request, str(exc))
    return redirect(reverse("client_portal:order_detail", args=[order_id]))


@require_POST
@login_required
def mark_all_notifications_read(request):
    lifecycle.mark_all_notifications_read(user=request.user)
    messages.success(request, "All notifications marked as read.")
    return redirect(reverse("client_portal:notifications"))