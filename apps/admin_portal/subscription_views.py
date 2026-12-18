from django.contrib import messages
from django.shortcuts import redirect, render
from django.urls import reverse
from django.views.decorators.http import require_POST

from apps.accounts.permissions import Perm, require_permission
from apps.admin_portal.views import _admin_ctx, _list
from apps.core.models import Subscription, SubscriptionApplication
from apps.crm.subscription_approval import approve_application, send_activation
from apps.storefront.subscription_apply import send_confirmation


def _rows(user):
    from apps.accounts.access import get_user_organization

    org = get_user_organization(user)
    qs = SubscriptionApplication.objects.select_related("package", "service")
    if org:
        qs = qs.filter(organization=org)
    return [
        {
            "id": row.public_id,
            "name": row.full_name,
            "company": row.business_name,
            "package": row.package.name,
            "status": row.status,
            "email": row.email,
        }
        for row in qs
    ]


@require_permission(Perm.CLIENT_MANAGE)
def subscription_requests(request):
    return _list(
        request,
        title="Subscription Requests",
        description="Applications waiting for review. Approval does not require payment.",
        url_name="admin_portal:subscription_requests",
        records=_rows(request.user),
        columns=[
            {"key": "id", "label": "Application"},
            {"key": "name", "label": "Name"},
            {"key": "company", "label": "Business"},
            {"key": "package", "label": "Package"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        detail_url_name="admin_portal:subscription_request_detail",
    )


@require_permission(Perm.CLIENT_MANAGE)
def subscription_request_detail(request, application_id):
    application = SubscriptionApplication.objects.select_related("package", "service", "lead", "client").filter(public_id=application_id).first()
    if not application:
        return redirect("admin_portal:subscription_requests")
    ctx = _admin_ctx(
        request,
        application.public_id,
        "Subscription request",
        url_name="admin_portal:subscription_requests",
        extra={"application": application},
    )
    return render(request, "admin_portal/subscription_request_detail.html", ctx)


@require_POST
@require_permission(Perm.CLIENT_MANAGE)
def subscription_request_action(request, application_id):
    application = SubscriptionApplication.objects.filter(public_id=application_id).first()
    if not application:
        return redirect("admin_portal:subscription_requests")
    action = request.POST.get("action")
    try:
        if action == "note":
            application.admin_notes = request.POST.get("admin_notes", "")
            application.status = request.POST.get("status") or application.status
            application.save(update_fields=["admin_notes", "status", "updated_at"])
            messages.success(request, "Application updated.")
        elif action == "approve":
            result = approve_application(
                application=application,
                actor=request.user,
                validity_days=int(request.POST.get("validity_days") or 30),
            )
            invitation = result["invitation"]
            if invitation:
                link = send_activation(result["application"], invitation)
                if link and result["application"].email.endswith("@demo.contentclub.example"):
                    messages.success(request, f"Approved. Demo activation link (email not sent): {link}")
                elif link:
                    messages.success(request, "Approved and activation email sent.")
                else:
                    messages.error(request, "Approved, but the activation email failed. Use resend.")
            else:
                messages.success(request, "Approved and linked to the existing active client. Password was not changed.")
        elif action == "resend":
            from apps.accounts.invitation import create_invitation
            from apps.accounts.models import AccountInvitation

            if not application.client_id:
                raise ValueError("Approve the application before resending activation.")
            invitation = create_invitation(
                user=application.client.user,
                invited_by=request.user,
                purpose=AccountInvitation.Purpose.CLIENT,
            )
            link = send_activation(application, invitation)
            messages.success(request, "Activation resent." if link else "Activation email failed.")
        elif action == "retry_email":
            send_confirmation(application)
            messages.success(request, "Confirmation email retried.")
        else:
            messages.error(request, "Unknown action.")
    except Exception as exc:
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:subscription_request_detail", args=[application_id]))


@require_permission(Perm.CLIENT_MANAGE)
def subscriptions(request):
    from apps.accounts.access import get_user_organization

    org = get_user_organization(request.user)
    qs = Subscription.objects.select_related("client", "package")
    if org:
        qs = qs.filter(organization=org)
    records = [
        {
            "id": row.public_id,
            "client": row.client.company_name,
            "package": row.package_snapshot_name or row.package.name,
            "status": row.status,
            "price": str(row.agreed_price),
        }
        for row in qs
    ]
    return _list(
        request,
        title="Subscriptions",
        description="Assigned packages. Recurring card collection is not enabled.",
        url_name="admin_portal:subscriptions",
        records=records,
        columns=[
            {"key": "id", "label": "Subscription"},
            {"key": "client", "label": "Client"},
            {"key": "package", "label": "Package"},
            {"key": "price", "label": "Agreed price"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        detail_url_name="admin_portal:subscription_detail",
    )


@require_permission(Perm.CLIENT_MANAGE)
def subscription_detail(request, subscription_id):
    row = Subscription.objects.select_related("client", "package").filter(public_id=subscription_id).first()
    if not row:
        return redirect("admin_portal:subscriptions")
    ctx = _admin_ctx(
        request,
        row.public_id,
        "Subscription",
        url_name="admin_portal:subscriptions",
        extra={"subscription": row},
    )
    return render(request, "admin_portal/subscription_detail.html", ctx)
