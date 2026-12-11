from django.shortcuts import redirect, render
from django.urls import reverse
from apps.core.dashboard import build_dashboard_context
from apps.core.dashboard_stats import employee_dashboard_extra
from apps.core.notifications.queries import enrich_dashboard_notifications
from apps.core.demo_user import attach_session_user
from apps.core.navigation import EMPLOYEE_NAV
from apps.core.workflow import WORKFLOW_STAGES, workflow_index
from apps.crm import portal_data as pdata


def _ctx(request, title, description, url_name, extra=None):
    base = build_dashboard_context(
        request=request,
        workspace="employee",
        workspace_label="Employee Workspace",
        nav_sections=EMPLOYEE_NAV,
        page_title=title,
        page_description=description,
        breadcrumbs=[{"label": "Employee", "url": reverse("employee_portal:dashboard")}],
        active_url_name=url_name,
        extra=extra or {},
    )
    enrich_dashboard_notifications(base, request)
    attach_session_user(base, "employee", {}, request)
    return base


def dashboard(request):
    ctx = _ctx(request, "My Dashboard", "Daily production overview and priorities.", "employee_portal:dashboard", employee_dashboard_extra(request.user))
    return render(request, "employee_portal/dashboard.html", ctx)


def tasks(request):
    tasks_list = pdata.employee_tasks(request.user)
    ctx = _ctx(request, "My Tasks", "List, card and Kanban views for assigned work.", "employee_portal:tasks", {
        "tasks": tasks_list,
        "workflow_stages": WORKFLOW_STAGES,
    })
    return render(request, "employee_portal/tasks.html", ctx)


def task_detail(request, task_id):
    record = pdata.task_by_public_id(request.user, task_id)
    if not record:
        return redirect("employee_portal:tasks")
    ctx = _ctx(request, record["title"], "Employee task execution workspace.", "employee_portal:tasks", {
        "record": record,
        "workflow_stages": WORKFLOW_STAGES,
        "current_stage": record["status"],
        "current_index": workflow_index(record["status"]),
        "activity_logs": [],
        "upload_attachment_url": reverse("employee_portal:upload_task_attachment", args=[task_id]),
    })
    return render(request, "employee_portal/task_detail.html", ctx)


def simple_list(request, title, description, url_name, template_name, extra=None):
    ctx = _ctx(request, title, description, url_name, extra or {})
    return render(request, template_name, ctx)


def orders(request):
    assigned = pdata.employee_orders(request.user)
    return simple_list(
        request,
        "Assigned Orders",
        "Orders linked to your queue.",
        "employee_portal:orders",
        "employee_portal/orders.html",
        {"orders": assigned},
    )


def production(request):
    columns = {s["key"]: [] for s in WORKFLOW_STAGES}
    for t in pdata.employee_tasks(request.user):
        key = t["status"] if t["status"] in columns else "in_production"
        columns[key].append(t)
    board = [{"stage": s, "tasks": columns[s["key"]]} for s in WORKFLOW_STAGES]
    return simple_list(
        request,
        "Production Board",
        "Kanban view for your assignments.",
        "employee_portal:production",
        "employee_portal/production.html",
        {"kanban_board": board},
    )


def calendar(request):
    return simple_list(request, "Calendar", "Deadlines and milestones.", "employee_portal:calendar", "employee_portal/calendar.html")


def deliverables(request):
    items = pdata.employee_tasks(request.user)[:10]
    return simple_list(
        request,
        "Deliverables",
        "Upload and track deliverables.",
        "employee_portal:deliverables",
        "employee_portal/deliverables.html",
        {"items": items},
    )


def revisions(request):
    return simple_list(request, "Revisions", "Revision requests and follow-ups.", "employee_portal:revisions", "employee_portal/revisions.html")


def notifications(request):
    from apps.core.notifications import queries as nq
    from django.urls import reverse

    page = nq.list_notifications(request.user, page=1)
    items = page.get("records", [])
    return simple_list(
        request,
        "Notifications",
        "Team updates.",
        "employee_portal:notifications",
        "employee_portal/notifications.html",
        {
            "items": items,
            "mark_all_read_url": reverse("employee_portal:action_mark_all_notifications_read"),
        },
    )


def profile(request):
    from apps.accounts.access import get_employee_profile

    emp = get_employee_profile(request.user)
    employee = {}
    if emp:
        u = request.user
        employee = {
            "first_name": u.first_name,
            "last_name": u.last_name,
            "email": u.email,
            "phone": u.phone,
            "employee_id": emp.public_id,
            "department": emp.department,
            "designation": emp.designation,
        }
    return simple_list(
        request,
        "My Profile",
        "Employee profile settings.",
        "employee_portal:profile",
        "employee_portal/profile.html",
        {
            "employee": employee,
            "profile_image_url": reverse("profile_image", args=[request.user.pk]) if request.user.profile_image else None,
        },
    )


def settings_page(request):
    return simple_list(request, "Settings", "Workspace preferences.", "employee_portal:settings", "employee_portal/settings.html")