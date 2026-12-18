from django.shortcuts import redirect, render
from django.urls import reverse

from apps.core.dashboard import build_dashboard_context
from apps.core.dashboard_stats import client_dashboard_extra
from apps.core.notifications.queries import enrich_dashboard_notifications
from apps.core.demo_user import attach_session_user
from apps.core.models import Package
from apps.core.navigation import CLIENT_NAV
from apps.core.workflow import WORKFLOW_STAGES, workflow_index
from apps.crm import portal_data as pdata


def _ctx(request, title, description, url_name, extra=None):
    base = build_dashboard_context(
        request=request,
        workspace="client",
        workspace_label="Client Portal",
        nav_sections=CLIENT_NAV,
        page_title=title,
        page_description=description,
        breadcrumbs=[{"label": "Client", "url": reverse("client_portal:dashboard")}],
        active_url_name=url_name,
        extra=extra or {},
    )
    base["client"] = pdata.client_profile_dict(request.user)
    enrich_dashboard_notifications(base, request)
    attach_session_user(base, "client", {}, request)
    return base


_ORDER_STAGE_LABELS = [
    "Order paid",
    "Brief complete",
    "Brief checked",
    "Queued",
    "In production",
    "Quality check",
    "Delivered",
    "Approved",
]
_ORDER_STAGE_INDEX = {
    "submitted": 0,
    "requirements_review": 1,
    "assigned": 3,
    "production": 4,
    "quality_review": 5,
    "client_review": 6,
    "final_delivery": 6,
    "completed": 7,
}


def dashboard(request):
    from decimal import Decimal

    from django.db.models import Sum

    from apps.accounts.access import get_client_profile
    from apps.core.models import Contract, InAppNotification, PaymentRecord, Subscription
    from apps.orders.models import Deliverable
    from apps.tasks.models import Task, TaskStatus

    orders = []
    for row in pdata.client_orders(request.user):
        item = dict(row)
        life = {"requested": 0, "approved_for_work": 0, "paid": 0, "brief_complete": 1, "brief_checked": 2, "queued": 3, "in_production": 4, "qa": 5, "delivered": 6, "approved": 7}
        item["stage_index"] = life.get(row.get("lifecycle"), _ORDER_STAGE_INDEX.get(row.get("status"), 0))
        item["status_label"] = _ORDER_STAGE_LABELS[item["stage_index"]]
        orders.append(item)
    profile = get_client_profile(request.user)
    subscription = Subscription.objects.filter(client=profile).select_related("package").first() if profile else None
    tasks = Task.objects.filter(client=profile) if profile else Task.objects.none()
    payments = PaymentRecord.objects.filter(client=profile) if profile else PaymentRecord.objects.none()
    billed = payments.aggregate(t=Sum("amount"))["t"] or Decimal("0")
    received = payments.aggregate(t=Sum("amount_received"))["t"] or Decimal("0")
    active_task_qs = tasks.exclude(status__in=[TaskStatus.COMPLETED, TaskStatus.CANCELLED])
    active_order_rows = [row for row in orders if row.get("lifecycle") not in {"approved", "delivered"} and row.get("status") != "completed"]
    task_allowance = subscription.task_allowance if subscription else 0
    order_allowance = subscription.order_allowance if subscription else 0
    ctx = _ctx(
        request,
        "Dashboard",
        "",
        "client_portal:dashboard",
        {
            "orders": orders,
            "order_stages": _ORDER_STAGE_LABELS,
            "subscription": subscription,
            "active_tasks": active_task_qs[:6],
            "active_task_count": active_task_qs.count(),
            "completed_tasks": tasks.filter(status=TaskStatus.COMPLETED).count(),
            "active_orders": active_order_rows[:6],
            "active_order_count": len(active_order_rows),
            "remaining_tasks": max(task_allowance - tasks.count(), 0) if task_allowance else None,
            "remaining_orders": max(order_allowance - len(orders), 0) if order_allowance else None,
            "deadlines": tasks.exclude(expected_delivery_date=None).order_by("expected_delivery_date")[:5],
            "deliverables": Deliverable.objects.filter(order__client=profile, client_visible=True)[:5] if profile else [],
            "contracts": Contract.objects.filter(client=profile)[:5] if profile else [],
            "billed": billed,
            "received": received,
            "outstanding": max(billed - received, Decimal("0")),
            "notifications": InAppNotification.objects.filter(recipient=request.user)[:5],
        },
    )
    return render(request, "client_portal/dashboard.html", ctx)


def packages(request):
    from apps.accounts.access import get_client_profile
    from apps.core.models import Subscription

    profile = get_client_profile(request.user)
    subscriptions = Subscription.objects.filter(client=profile).select_related("package") if profile else []
    return render(
        request,
        "client_portal/packages.html",
        _ctx(request, "My Package", "Your assigned subscription.", "client_portal:packages", {"subscriptions": subscriptions}),
    )


def orders(request):
    from apps.accounts.access import get_client_profile
    from apps.core.models import Subscription

    profile = get_client_profile(request.user)
    subscriptions = Subscription.objects.filter(client=profile).select_related("package") if profile else []
    return render(
        request,
        "client_portal/orders.html",
        _ctx(
            request,
            "My Orders",
            "Order history and status.",
            "client_portal:orders",
            {"orders": pdata.client_orders(request.user), "subscriptions": subscriptions},
        ),
    )


def order_detail(request, order_id):
    from apps.accounts.access import get_client_profile, user_can_access_order
    from apps.orders.models import Order

    profile = get_client_profile(request.user)
    order = None
    if profile:
        order = Order.objects.filter(client=profile, public_id=order_id).first()
    if order is None or not user_can_access_order(request.user, order):
        return redirect("client_portal:orders")
    record = pdata.order_by_public_id(request.user, order_id)
    if not record:
        return redirect("client_portal:orders")
    from apps.crm.portal_data import _attachment_list

    attachments = _attachment_list(order=order)
    return render(
        request,
        "client_portal/order_detail.html",
        _ctx(
            request,
            record["title"],
            "Order details and linked tasks.",
            "client_portal:orders",
            {
                "record": record,
                "attachments": attachments,
                "upload_requirement_url": reverse("client_portal:upload_order_requirement", args=[order_id]),
            },
        ),
    )


def tasks(request):
    all_tasks = pdata.client_tasks(request.user)
    status_filter = request.GET.get("status", "").strip()
    tasks_list = all_tasks
    if status_filter:
        tasks_list = [t for t in all_tasks if t.get("status") == status_filter]
    for t in tasks_list:
        t["workflow_index"] = workflow_index(t.get("status", ""))
    stats = {
        "total": len(all_tasks),
        "in_progress": sum(1 for t in all_tasks if t.get("status") == "in_production"),
        "review": sum(1 for t in all_tasks if t.get("status") == "client_review"),
        "completed": sum(1 for t in all_tasks if t.get("status") == "completed"),
    }
    return render(
        request,
        "client_portal/tasks.html",
        _ctx(request, "My Tasks", "Production tasks and approvals.", "client_portal:tasks", {
            "tasks": tasks_list,
            "task_stats": stats,
            "status_filter": status_filter,
            "workflow_stages": WORKFLOW_STAGES,
        }),
    )


def task_detail(request, task_id):
    record = pdata.task_by_public_id(request.user, task_id)
    if not record:
        return redirect("client_portal:tasks")
    from apps.tasks.models import TaskStatus

    can_review = False
    if record.get("raw_status") == TaskStatus.REVIEW:
        can_review = True
    return render(
        request,
        "client_portal/task_detail.html",
        _ctx(request, record["title"], "Task progress and deliverables.", "client_portal:tasks", {
            "record": record,
            "workflow_stages": WORKFLOW_STAGES,
            "current_stage": record["status"],
            "current_index": workflow_index(record["status"]),
            "can_review": can_review,
            "approve_url": reverse("client_portal:action_client_task_approve", args=[task_id]),
            "revision_url": reverse("client_portal:action_client_task_revision", args=[task_id]),
        }),
    )


def approvals(request):
    tasks = [t for t in pdata.client_tasks(request.user) if t["status"] == "client_review"]
    return render(
        request,
        "client_portal/approvals.html",
        _ctx(request, "Approvals", "Items awaiting your review.", "client_portal:approvals", {"tasks": tasks}),
    )


def deliverables(request):
    from apps.accounts.access import get_client_profile
    from apps.orders.models import Deliverable

    profile = get_client_profile(request.user)
    rows = []
    if profile:
        rows = Deliverable.objects.filter(order__client=profile, client_visible=True).select_related("order")
    return render(
        request,
        "client_portal/deliverables.html",
        _ctx(request, "Deliverables", "Files released to you.", "client_portal:deliverables", {"files": rows}),
    )


def payments(request):
    from apps.accounts.access import get_client_profile
    from apps.core.models import PaymentRecord

    profile = get_client_profile(request.user)
    rows = PaymentRecord.objects.filter(client=profile).order_by("-created_at") if profile else []
    return render(
        request,
        "client_portal/payments.html",
        _ctx(request, "Payments", "Demo invoices are not tax invoices.", "client_portal:payments", {"payments": rows}),
    )


def contracts(request):
    from apps.accounts.access import get_client_profile
    from apps.core.models import Contract

    profile = get_client_profile(request.user)
    rows = Contract.objects.filter(client=profile) if profile else []
    return render(
        request,
        "client_portal/contracts.html",
        _ctx(request, "Contracts", "Acknowledgement is not a digital signature.", "client_portal:contracts", {"contracts": rows}),
    )


def download_invoice(request, payment_id):
    from django.http import HttpResponse, HttpResponseForbidden

    from apps.accounts.access import get_client_profile
    from apps.core.models import PaymentRecord
    from apps.orders.demo_pdf import build_pdf

    profile = get_client_profile(request.user)
    payment = PaymentRecord.objects.filter(public_id=payment_id, client=profile).first()
    if not payment:
        return HttpResponseForbidden("You cannot download this invoice.")
    pdf = build_pdf([
        "DEMO — NOT A TAX INVOICE",
        payment.public_id,
        f"Base {payment.base_amount}",
        f"GST {payment.gst_amount}",
        f"Total {payment.amount}",
        f"Received {payment.amount_received}",
        f"Outstanding {payment.amount - payment.amount_received}",
        payment.status,
        payment.method,
        payment.reference,
        str(payment.recorded_at.date()) if payment.recorded_at else "",
    ])
    response = HttpResponse(pdf, content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="{payment.public_id}.pdf"'
    return response


def acknowledge_contract(request, contract_id):
    from django.utils import timezone
    from django.views.decorators.http import require_POST

    from apps.accounts.access import get_client_profile
    from apps.core.models import Contract

    if request.method != "POST":
        return redirect("client_portal:contracts")
    profile = get_client_profile(request.user)
    contract = Contract.objects.filter(public_id=contract_id, client=profile).first()
    if contract:
        contract.acknowledged_at = timezone.now()
        contract.acknowledged_by = request.user
        contract.document_status = "accepted"
        contract.save(update_fields=["acknowledged_at", "acknowledged_by", "document_status", "updated_at"])
    return redirect("client_portal:contracts")


def download_contract(request, contract_id):
    from django.http import FileResponse, HttpResponseForbidden

    from apps.accounts.access import get_client_profile
    from apps.core.models import Contract

    profile = get_client_profile(request.user)
    contract = Contract.objects.filter(public_id=contract_id, client=profile).first()
    if not contract or not contract.document_file:
        return HttpResponseForbidden("You cannot download this contract.")
    return FileResponse(contract.document_file.open("rb"), as_attachment=True, filename=f"{contract.public_id}.pdf")


def download_deliverable(request, deliverable_id):
    from django.http import FileResponse, HttpResponseForbidden

    from apps.accounts.access import get_client_profile
    from apps.orders.models import Deliverable

    profile = get_client_profile(request.user)
    row = Deliverable.objects.filter(public_id=deliverable_id, order__client=profile, client_visible=True).first()
    if not row:
        return HttpResponseForbidden("This file is not released to you.")
    return FileResponse(row.stored_file.open("rb"), as_attachment=True, filename=row.stored_file.name.rsplit("/", 1)[-1])


def reports(request):
    from apps.core.report_views import client_reports

    return client_reports(request)


def notifications(request):
    from apps.core.notifications import queries as nq
    from apps.crm.listing import list_params

    params = list_params(request)
    page = nq.list_notifications(request.user, read_filter=request.GET.get("read", ""), page=params["page"])
    return render(
        request,
        "client_portal/notifications.html",
        _ctx(request, "Notifications", "Updates on your projects.", "client_portal:notifications", {
            "items": page["records"],
            "pagination": page.get("pagination"),
            "mark_all_read_url": reverse("client_portal:action_mark_all_notifications_read"),
        }),
    )


def profile(request):
    return render(
        request,
        "client_portal/profile.html",
        _ctx(request, "Profile", "Account settings.", "client_portal:profile", {
            "profile_image_url": reverse("profile_image", args=[request.user.pk]) if request.user.profile_image else None,
        }),
    )


def settings_page(request):
    return render(request, "client_portal/settings.html", _ctx(request, "Settings", "Portal preferences.", "client_portal:settings"))


def support(request):
    client = pdata.client_profile_dict(request.user)
    return render(request, "client_portal/support.html", _ctx(request, "Support", "Get help from the studio.", "client_portal:support", {"client": client}))