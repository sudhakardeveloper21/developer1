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


def dashboard(request):
    ctx = _ctx(request, "Welcome back", "Your content production overview.", "client_portal:dashboard", client_dashboard_extra(request.user))
    return render(request, "client_portal/dashboard.html", ctx)


def packages(request):
    rows = [
        {"name": p.name, "description": p.description, "base_price": float(p.base_price)}
        for p in Package.objects.filter(status="active").select_related("service")[:50]
    ]
    return render(
        request,
        "client_portal/packages.html",
        _ctx(request, "My Packages", "Package usage and inclusions.", "client_portal:packages", {"packages": rows}),
    )


def orders(request):
    return render(
        request,
        "client_portal/orders.html",
        _ctx(request, "My Orders", "Order history and status.", "client_portal:orders", {"orders": pdata.client_orders(request.user)}),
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
    return render(
        request,
        "client_portal/deliverables.html",
        _ctx(request, "Deliverables", "Final files and downloads.", "client_portal:deliverables", {"tasks": pdata.client_tasks(request.user)}),
    )


def payments(request):
    return render(
        request,
        "client_portal/payments.html",
        _ctx(request, "Payments", "Invoices and payment history.", "client_portal:payments", {"payments": []}),
    )


def contracts(request):
    return render(
        request,
        "client_portal/contracts.html",
        _ctx(request, "Contracts", "Agreements and terms.", "client_portal:contracts", {"contracts": []}),
    )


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