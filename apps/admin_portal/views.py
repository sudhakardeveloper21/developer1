from apps.admin_portal.delete_records import deletion_rows
from django.shortcuts import redirect, render
from django.urls import reverse

from apps.core.dashboard import build_dashboard_context
from apps.core.demo_user import attach_session_user
from apps.admin_portal import data as crm_data
from apps.admin_portal import detail_data
from apps.admin_portal import extra_data
from apps.core.dashboard_stats import admin_dashboard_extra
from apps.crm import listing as list_util
from apps.core.navigation import ADMIN_NAV
from apps.core.workflow import WORKFLOW_STAGES, workflow_index


def _admin_ctx(request, title, description="", breadcrumbs=None, url_name=None, extra=None):
    ctx = build_dashboard_context(
        request=request,
        workspace="admin",
        workspace_label="Admin Workspace",
        nav_sections=ADMIN_NAV,
        page_title=title,
        page_description=description,
        breadcrumbs=breadcrumbs or [{"label": "Admin", "url": reverse("admin_portal:dashboard")}],
        active_url_name=url_name,
        extra=extra or {},
    )
    from apps.core.notifications.queries import enrich_dashboard_notifications

    enrich_dashboard_notifications(ctx, request)
    attach_session_user(ctx, "admin", {}, request)
    return ctx


def dashboard(request):
    ctx = _admin_ctx(
        request,
        "Executive Dashboard",
        "Operational overview from your organization data.",
        url_name="admin_portal:dashboard",
        extra=admin_dashboard_extra(request.user),
    )
    return render(request, "admin_portal/dashboard.html", ctx)


def _detail_base(detail_url_name: str, placeholder: str = "detail") -> str:
    return reverse(detail_url_name, args=[placeholder]).replace(f"{placeholder}/", "")


def _list(
    request,
    *,
    title,
    description,
    url_name,
    records,
    columns,
    detail_url_name,
    filters=None,
    add_modal=None,
    row_actions=False,
    status_filter_key: str = "status",
):
    params = list_util.list_params(request)
    filtered = list_util.filter_dict_rows(records, q=params["q"], status=params["status"], status_key=status_filter_key)
    page = list_util.paginate_records(filtered, page=params["page"], per_page=params["per_page"])
    ctx = _admin_ctx(request, title, description, url_name=url_name, extra={
        "records": deletion_rows(request, url_name, page["records"]),
        "list_columns": columns,
        "list_filters": filters or ["active", "pending", "inactive"],
        "list_q": params["q"],
        "list_status": params["status"],
        "pagination": page["pagination"],
        "detail_url_base": _detail_base(detail_url_name),
        "dashboard_url": reverse("admin_portal:dashboard"),
        "empty_title": f"No {title.lower()} found",
        "empty_message": "No matching records in your organization.",
        "add_modal_id": add_modal["id"] if add_modal else None,
        "add_button_label": add_modal["label"] if add_modal else None,
        "add_modal_template": add_modal["template"] if add_modal else None,
        "row_actions": row_actions,
        "row_entity_label": title.removesuffix("s") if title.endswith("s") else title,
    })
    return render(request, "admin_portal/list.html", ctx)


def leads(request):
    return _list(
        request,
        title="Leads",
        description="Inbound lead pipeline for sales and studio managers.",
        url_name="admin_portal:leads",
        records=extra_data.leads_for_user(request.user),
        columns=[
            {"key": "id", "label": "Lead ID"},
            {"key": "name", "label": "Name"},
            {"key": "company", "label": "Company"},
            {"key": "status", "label": "Status", "type": "status"},
            {"key": "source", "label": "Source"},
        ],
        detail_url_name="admin_portal:lead_detail",
        add_modal={"id": "modal-add-lead", "label": "Add Lead", "template": "forms/add_lead_modal.html"},
    )


def lead_detail(request, lead_id):
    record = extra_data.lead_detail(request.user, lead_id)
    if not record:
        return redirect("admin_portal:leads")
    ctx = _admin_ctx(request, record["name"], "Lead detail and qualification.", url_name="admin_portal:leads", extra={
        "record": record,
        "overview_fields": [
            {"key": "id", "label": "Lead ID"},
            {"key": "email", "label": "Email"},
            {"key": "phone", "label": "Phone"},
            {"key": "status", "label": "Status", "type": "status"},
            {"key": "source", "label": "Source"},
            {"key": "created_at", "label": "Created"},
        ],
        "summary_items": [{"label": "Assigned", "value": record.get("assigned_to") or "—"}],
        "activity_logs": extra_data.activity_logs_for_user(request.user)[:8],
        "related_records": [],
        "lead_edit_url": reverse("admin_portal:action_update_lead", args=[lead_id]),
    })
    return render(request, "admin_portal/detail.html", ctx)


def clients(request):
    records = crm_data.clients_for_user(request.user)
    return _list(
        request,
        title="Clients",
        description="Client organizations and account ownership.",
        url_name="admin_portal:clients",
        records=records,
        columns=[
            {"key": "id", "label": "Client ID"},
            {"key": "company", "label": "Company"},
            {"key": "name", "label": "Contact"},
            {"key": "city", "label": "City"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        detail_url_name="admin_portal:client_detail",
        add_modal={"id": "modal-add-client", "label": "Add Client", "template": "forms/add_client_modal.html"},
        row_actions=True,
    )


def client_detail(request, client_id):
    loaded = detail_data.client_detail_context(request.user, client_id)
    if not loaded:
        return redirect("admin_portal:clients")
    record = loaded["record"]
    orders = loaded["orders"]
    ctx = _admin_ctx(request, record["company"], "Client account overview and related production records.", url_name="admin_portal:clients", extra={
        "record": record,
        "overview_fields": [
            {"key": "id", "label": "Client ID"},
            {"key": "name", "label": "Contact"},
            {"key": "email", "label": "Email"},
            {"key": "phone", "label": "Phone"},
            {"key": "industry", "label": "Industry"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        "summary_items": [{"label": "Active orders", "value": str(len(orders))}],
        "activity_logs": loaded["activity_logs"],
        "related_records": [{"label": o["id"], "url": reverse("admin_portal:order_detail", args=[o["id"]])} for o in orders],
        "client_edit_url": reverse("admin_portal:action_update_client", args=[client_id]),
    })
    return render(request, "admin_portal/detail.html", ctx)


def employees(request):
    records = crm_data.employees_for_user(request.user)
    return _list(
        request,
        title="Employees",
        description="Creative and operations team roster.",
        url_name="admin_portal:employees",
        records=records,
        columns=[
            {"key": "employee_id", "label": "Employee ID"},
            {"key": "name", "label": "Name"},
            {"key": "designation", "label": "Designation"},
            {"key": "department", "label": "Department"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        detail_url_name="admin_portal:employee_detail",
        add_modal={"id": "modal-add-employee", "label": "Add Employee", "template": "forms/add_employee_modal.html"},
        row_actions=True,
    )


def employee_detail(request, employee_id):
    loaded = detail_data.employee_detail_context(request.user, employee_id)
    if not loaded:
        return redirect("admin_portal:employees")
    record = loaded["record"]
    tasks = loaded["tasks"]
    ctx = _admin_ctx(request, record["name"], "Employee profile, workload and assignments.", url_name="admin_portal:employees", extra={
        "record": record,
        "overview_fields": [
            {"key": "employee_id", "label": "Employee ID"},
            {"key": "email", "label": "Email"},
            {"key": "designation", "label": "Designation"},
            {"key": "department", "label": "Department"},
            {"key": "role", "label": "Role"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        "summary_items": [{"label": "Workload", "value": f"{record.get('workload_percent', 0)}%"}],
        "activity_logs": loaded["activity_logs"],
        "related_records": [{"label": t["title"], "url": reverse("admin_portal:task_detail", args=[t["id"]])} for t in tasks],
        "employee_edit_url": reverse("admin_portal:action_update_employee", args=[employee_id]),
    })
    return render(request, "admin_portal/detail.html", ctx)


def administrators(request):
    records = crm_data.administrators_for_user(request.user)
    return _list(
        request,
        title="Administrators",
        description="Internal administrators and permission preview.",
        url_name="admin_portal:administrators",
        records=records,
        columns=[
            {"key": "id", "label": "Admin ID"},
            {"key": "name", "label": "Name"},
            {"key": "role", "label": "Role"},
            {"key": "department", "label": "Department"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        detail_url_name="admin_portal:administrator_detail",
        add_modal={"id": "modal-add-admin", "label": "Add Administrator", "template": "forms/add_administrator_modal.html"},
        row_actions=True,
    )


def administrator_detail(request, admin_id):
    loaded = detail_data.administrator_detail_context(request.user, admin_id)
    if not loaded:
        return redirect("admin_portal:administrators")
    record = loaded["record"]
    from apps.accounts.models import User
    from apps.accounts.permission_matrix import matrix_for_user

    admin_user = User.objects.filter(pk=admin_id).first()
    ctx = _admin_ctx(request, record["name"], "Administrator account and effective permissions.", url_name="admin_portal:administrators", extra={
        "record": record,
        "permission_matrix": matrix_for_user(admin_user) if admin_user else [],
        "overview_fields": [
            {"key": "id", "label": "Admin ID"},
            {"key": "email", "label": "Email"},
            {"key": "phone", "label": "Phone"},
            {"key": "role", "label": "Role"},
            {"key": "department", "label": "Department"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        "summary_items": [{"label": "Access level", "value": "Organization admin"}],
        "activity_logs": loaded["activity_logs"],
        "related_records": [],
        "admin_edit_url": reverse("admin_portal:action_update_administrator", args=[admin_id]),
    })
    return render(request, "admin_portal/administrator_detail.html", ctx)


def orders(request):
    records = crm_data.orders_for_user(request.user)
    return _list(
        request,
        title="Orders",
        description="Orders across services, packages and production teams.",
        url_name="admin_portal:orders",
        records=records,
        columns=[
            {"key": "id", "label": "Order ID"},
            {"key": "client_name", "label": "Client"},
            {"key": "service", "label": "Service"},
            {"key": "total", "label": "Amount"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        detail_url_name="admin_portal:order_detail",
        add_modal={"id": "modal-add-order", "label": "Add Order", "template": "forms/add_order_modal.html"},
    )


def order_detail(request, order_id):
    loaded = detail_data.order_detail_context(request.user, order_id)
    if not loaded:
        return redirect("admin_portal:orders")
    record = loaded["record"]
    tasks = loaded["tasks"]
    ctx = _admin_ctx(request, record["id"], "Order production timeline and billing summary.", url_name="admin_portal:orders", extra={
        "record": record,
        "order_next_stages": loaded.get("order_next_stages", []),
        "status_history": loaded.get("status_history", []),
        "order_transition_url": reverse("admin_portal:action_order_transition", args=[order_id]),
        "order_edit_url": reverse("admin_portal:action_update_order", args=[order_id]),
        "order_upload_url": reverse("admin_portal:upload_order_attachment", args=[order_id]),
        "order_attachments": loaded.get("order_attachments", []),
        "order_requirements": loaded.get("order_requirements", ""),
        "overview_fields": [
            {"key": "client_name", "label": "Client"},
            {"key": "service_name", "label": "Service"},
            {"key": "package_name", "label": "Package"},
            {"key": "amount", "label": "Amount", "type": "inr"},
            {"key": "priority", "label": "Priority"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        "summary_items": [{"label": "Linked tasks", "value": str(len(tasks))}],
        "activity_logs": loaded["activity_logs"],
        "related_records": [{"label": t["id"], "url": reverse("admin_portal:task_detail", args=[t["id"]])} for t in tasks],
    })
    return render(request, "admin_portal/detail.html", ctx)


def tasks(request):
    records = crm_data.tasks_for_user(request.user)
    return _list(
        request,
        title="Tasks",
        description="Production tasks across the eight-stage workflow.",
        url_name="admin_portal:tasks",
        records=records,
        columns=[
            {"key": "id", "label": "Task ID"},
            {"key": "title", "label": "Title"},
            {"key": "order_id", "label": "Order"},
            {"key": "priority", "label": "Priority"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        detail_url_name="admin_portal:task_detail",
        add_modal={"id": "modal-add-task", "label": "Add Task", "template": "forms/add_task_modal.html"},
        row_actions=True,
    )


def task_detail(request, task_id):
    loaded = detail_data.task_detail_context(request.user, task_id)
    if not loaded:
        return redirect("admin_portal:tasks")
    record = loaded["record"]
    ctx = _admin_ctx(request, record["title"], "Task workflow, assignments and deliverables.", url_name="admin_portal:tasks", extra={
        "record": record,
        "workflow_stages": WORKFLOW_STAGES,
        "current_stage": record["status"],
        "current_index": workflow_index(record["status"]),
        "overview_fields": [
            {"key": "id", "label": "Task ID"},
            {"key": "order_id", "label": "Order"},
            {"key": "client_name", "label": "Client"},
            {"key": "priority", "label": "Priority"},
            {"key": "due_date", "label": "Due Date"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        "summary_items": [{"label": "Progress", "value": f"{record.get('progress', 0)}%"}],
        "activity_logs": loaded["activity_logs"],
        "related_records": [{"label": record["order_id"], "url": reverse("admin_portal:order_detail", args=[record["order_id"]])}],
        "upload_attachment_url": reverse("admin_portal:upload_task_attachment", args=[task_id]),
        "task_edit_url": reverse("admin_portal:action_update_task", args=[task_id]),
    })
    return render(request, "admin_portal/task_detail.html", ctx)


def production(request):
    columns = {stage["key"]: [] for stage in WORKFLOW_STAGES}
    for task in crm_data.tasks_for_user(request.user):
        key = task["status"] if task["status"] in columns else "in_production"
        columns[key].append(task)
    kanban_board = [{"stage": stage, "tasks": columns[stage["key"]]} for stage in WORKFLOW_STAGES]
    ctx = _admin_ctx(request, "Production Board", "Kanban board mapped to the eight-stage workflow.", url_name="admin_portal:production", extra={
        "workflow_stages": WORKFLOW_STAGES,
        "kanban_board": kanban_board,
    })
    return render(request, "admin_portal/production.html", ctx)


def approvals(request):
    records = [t for t in crm_data.tasks_for_user(request.user) if t["status"] in {"client_review", "quality_review"}]
    return _list(request, title="Approvals", description="Items awaiting internal or client approval.", url_name="admin_portal:approvals", records=records, columns=[
        {"key": "id", "label": "Task ID"},
        {"key": "title", "label": "Title"},
        {"key": "client_name", "label": "Client"},
        {"key": "status", "label": "Stage", "type": "status"},
        {"key": "due_date", "label": "Due"},
    ], detail_url_name="admin_portal:task_detail")


def deliverables(request):
    records = [
        {**t, "name": t["title"], "attachments_count": 0}
        for t in crm_data.tasks_for_user(request.user)
        if t["status"] in {"final_delivery", "completed", "client_review"}
    ]
    return _list(request, title="Deliverables", description="Demonstration deliverable tracking.", url_name="admin_portal:deliverables", records=records, columns=[
        {"key": "id", "label": "Task ID"},
        {"key": "name", "label": "Deliverable"},
        {"key": "client_name", "label": "Client"},
        {"key": "status", "label": "Status", "type": "status"},
        {"key": "attachments_count", "label": "Files"},
    ], detail_url_name="admin_portal:task_detail")


def services(request):
    records = crm_data.services_for_user(request.user)
    return _list(request, title="Services", description="Service catalog.", url_name="admin_portal:services", records=records, columns=[
        {"key": "slug", "label": "Slug"},
        {"key": "name", "label": "Service"},
        {"key": "status", "label": "Status", "type": "status"},
    ], detail_url_name="admin_portal:service_detail")


def service_detail(request, service_id):
    from apps.core.models import Service

    service = Service.objects.filter(slug=service_id).first()
    if not service:
        return redirect("admin_portal:services")
    record = {"id": service.slug, "name": service.name, "description": service.description, "status": service.status, "publication_status": service.publication_status, "sort_order": service.sort_order, "homepage_visible": service.homepage_visible}
    ctx = _admin_ctx(request, record["name"], "Service definition and package associations.", url_name="admin_portal:services", extra={
        "record": record,
        "overview_fields": [
            {"key": "id", "label": "Service slug"},
            {"key": "description", "label": "Description"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        "summary_items": [],
        "activity_logs": extra_data.activity_logs_for_user(request.user)[:6],
        "related_records": [],
        "service_edit_url": reverse("admin_portal:action_update_service", args=[service_id]),
    })
    return render(request, "admin_portal/detail.html", ctx)


def packages(request):
    records = crm_data.packages_for_user(request.user)
    return _list(request, title="Packages", description="Packaged offerings.", url_name="admin_portal:packages", records=records, columns=[
        {"key": "slug", "label": "Slug"},
        {"key": "name", "label": "Package"},
        {"key": "service_name", "label": "Service"},
        {"key": "price", "label": "Price"},
        {"key": "status", "label": "Status", "type": "status"},
    ], detail_url_name="admin_portal:package_detail")


def package_detail(request, package_id):
    from apps.core.models import Package

    package = Package.objects.select_related("service").filter(slug=package_id).first()
    if not package:
        return redirect("admin_portal:packages")
    record = {
        "id": package.slug,
        "name": package.name,
        "price": package.base_price,
        "promotional_price": package.promotional_price or "",
        "gst_rate": package.gst_rate,
        "service_name": package.service.name,
        "status": package.status,
        "publication_status": package.publication_status,
        "turnaround_days": package.turnaround_days,
        "revisions_included": package.revisions_included,
        "ai_credit_budget": package.ai_credit_budget,
        "billing_type": package.billing_type,
        "billing_interval": package.billing_interval,
        "subscription_months": package.subscription_months,
        "task_allowance": package.task_allowance,
        "order_allowance": package.order_allowance,
        "sort_order": package.sort_order,
        "badge": package.badge,
        "cta_text": package.cta_text,
        "homepage_visible": package.homepage_visible,
        "featured": package.featured,
        "short_description": package.short_description,
        "description": package.description,
        "deliverables": "\n".join(package.deliverable_lines.values_list("text", flat=True)),
        "terms": package.terms,
        "pricing_note": package.pricing_note,
    }
    ctx = _admin_ctx(request, record["name"], "Package deliverables and inclusions.", url_name="admin_portal:packages", extra={
        "record": record,
        "overview_fields": [
            {"key": "id", "label": "Package slug"},
            {"key": "price", "label": "Price", "type": "inr"},
            {"key": "service_name", "label": "Service"},
            {"key": "status", "label": "Status", "type": "status"},
        ],
        "summary_items": [],
        "activity_logs": extra_data.activity_logs_for_user(request.user)[:6],
        "related_records": [],
        "package_edit_url": reverse("admin_portal:action_update_package", args=[package_id]),
    })
    return render(request, "admin_portal/detail.html", ctx)


def payments(request):
    return _list(request, title="Payments", description="Manual payment records (no live gateway).", url_name="admin_portal:payments", records=extra_data.payments_for_user(request.user), columns=[
        {"key": "id", "label": "Payment ID"},
        {"key": "client_name", "label": "Client"},
        {"key": "amount", "label": "Amount", "type": "inr"},
        {"key": "status", "label": "Status", "type": "status"},
        {"key": "due_date", "label": "Due Date"},
    ], detail_url_name="admin_portal:payment_detail", add_modal={"id": "modal-add-payment", "label": "Add Payment", "template": "forms/add_payment_modal.html"})


def payment_detail(request, payment_id):
    record = extra_data.payment_detail(request.user, payment_id)
    if not record:
        return redirect("admin_portal:payments")
    ctx = _admin_ctx(request, record["id"], "Manual payment record.", url_name="admin_portal:payments", extra={
        "record": record,
        "overview_fields": [
            {"key": "order_id", "label": "Order"},
            {"key": "client_name", "label": "Client"},
            {"key": "amount", "label": "Agreed / billed amount", "type": "inr"},
            {"key": "base_amount", "label": "Package amount", "type": "inr"},
            {"key": "gst_amount", "label": "GST", "type": "inr"},
            {"key": "amount_received", "label": "Amount received", "type": "inr"},
            {"key": "status", "label": "Status", "type": "status"},
            {"key": "method", "label": "Method"},
            {"key": "reference", "label": "Reference"},
        ],
        "summary_items": [
            {"label": "Paid date", "value": record.get("paid_date") or "—"},
            {"label": "Outstanding", "value": str(record.get("amount") - record.get("amount_received"))},
        ],
        "activity_logs": extra_data.activity_logs_for_user(request.user)[:6],
        "related_records": ([{"label": record["order_id"], "url": reverse("admin_portal:order_detail", args=[record["order_id"]])}] if record.get("order_id") else []),
        "record_payment_url": reverse("admin_portal:action_record_payment", args=[payment_id]) if record["status"] not in {"refunded", "cancelled", "waived"} else None,
    })
    return render(request, "admin_portal/detail.html", ctx)


def contracts(request):
    return _list(request, title="Contracts", description="Client agreements and renewal tracking.", url_name="admin_portal:contracts", records=extra_data.contracts_for_user(request.user), columns=[
        {"key": "id", "label": "Contract ID"},
        {"key": "client_name", "label": "Client"},
        {"key": "value", "label": "Value", "type": "inr"},
        {"key": "status", "label": "Status", "type": "status"},
        {"key": "end_date", "label": "End Date"},
    ], detail_url_name="admin_portal:contract_detail", add_modal={"id": "modal-add-contract", "label": "Add Contract", "template": "forms/add_contract_modal.html"})


def contract_detail(request, contract_id):
    record = extra_data.contract_detail(request.user, contract_id)
    if not record:
        return redirect("admin_portal:contracts")
    ctx = _admin_ctx(request, record["title"], "Contract metadata and linked documents.", url_name="admin_portal:contracts", extra={
        "record": {**record, "description": record.get("notes", "")},
        "overview_fields": [
            {"key": "id", "label": "Contract ID"},
            {"key": "client_name", "label": "Client"},
            {"key": "value", "label": "Value", "type": "inr"},
            {"key": "status", "label": "Status", "type": "status"},
            {"key": "start_date", "label": "Start"},
            {"key": "end_date", "label": "End"},
        ],
        "summary_items": [],
        "activity_logs": extra_data.activity_logs_for_user(request.user)[:6],
        "related_records": [],
        "contract_edit_url": reverse("admin_portal:action_update_contract", args=[contract_id]),
    })
    return render(request, "admin_portal/detail.html", ctx)


def reports(request):
    from apps.core.report_views import admin_reports

    return admin_reports(request)


def reports_legacy(request):
    from apps.accounts.access import get_user_organization
    from apps.core.models import PaymentRecord, SubscriptionApplication
    from apps.orders.models import Order
    from apps.tasks.models import Task

    org = get_user_organization(request.user)
    ctx = _admin_ctx(
        request,
        "Reports",
        "Counts calculated from this organization's records.",
        url_name="admin_portal:reports",
        extra={
            "report": {
                "applications": SubscriptionApplication.objects.filter(organization=org).count() if org else 0,
                "orders": Order.objects.filter(organization=org).count() if org else 0,
                "tasks": Task.objects.filter(organization=org).count() if org else 0,
                "payments": PaymentRecord.objects.filter(organization=org).count() if org else 0,
            }
        },
    )
    return render(request, "admin_portal/reports.html", ctx)


def activity_logs(request):
    return _list(request, title="Activity Logs", description="Recent workspace actions.", url_name="admin_portal:activity_logs", records=extra_data.activity_logs_for_user(request.user), columns=[
        {"key": "id", "label": "Log ID"},
        {"key": "actor", "label": "Actor"},
        {"key": "action", "label": "Action"},
        {"key": "target", "label": "Target"},
        {"key": "timestamp", "label": "Timestamp"},
    ], detail_url_name="admin_portal:activity_log_detail")


def activity_log_detail(request, log_id):
    rows = extra_data.activity_logs_for_user(request.user)
    record = next((r for r in rows if r["id"] == log_id), None)
    if not record:
        return redirect("admin_portal:activity_logs")
    ctx = _admin_ctx(request, record["id"], "Single activity event details.", url_name="admin_portal:activity_logs", extra={
        "record": record,
        "overview_fields": [
            {"key": "actor", "label": "Actor"},
            {"key": "action", "label": "Action"},
            {"key": "target", "label": "Target"},
            {"key": "timestamp", "label": "Timestamp"},
        ],
        "summary_items": [],
        "activity_logs": rows[:6],
        "related_records": [],
    })
    return render(request, "admin_portal/detail.html", ctx)


def notifications(request):
    from apps.core.notifications import queries as nq
    from apps.crm.listing import list_params

    params = list_params(request)
    page = nq.list_notifications(request.user, read_filter=request.GET.get("read", ""), page=params["page"])
    return _list(request, title="Notifications", description="Your administrative alerts.", url_name="admin_portal:notifications", records=page["records"], columns=[
        {"key": "id", "label": "ID"},
        {"key": "title", "label": "Title"},
        {"key": "workspace", "label": "Workspace"},
        {"key": "time", "label": "Date"},
    ], detail_url_name="admin_portal:notification_detail")


def notification_detail(request, notification_id):
    record = extra_data.notification_detail(request.user, notification_id)
    if not record:
        return redirect("admin_portal:notifications")
    ctx = _admin_ctx(request, record["title"], record.get("message", ""), url_name="admin_portal:notifications", extra={
        "record": {**record, "description": record.get("message", "")},
        "overview_fields": [
            {"key": "id", "label": "Notification ID"},
            {"key": "workspace", "label": "Workspace"},
            {"key": "time", "label": "Timestamp"},
        ],
        "summary_items": [{"label": "Read", "value": "Yes" if record.get("read") else "No"}],
        "activity_logs": extra_data.activity_logs_for_user(request.user)[:6],
        "related_records": [],
        "mark_read_url": reverse("admin_portal:action_mark_notification_read", args=[notification_id]),
    })
    return render(request, "admin_portal/detail.html", ctx)


def settings_page(request):
    ctx = _admin_ctx(request, "Settings", "Organization, branding and workflow configuration previews.", url_name="admin_portal:settings")
    return render(request, "admin_portal/settings.html", ctx)


def profile(request):
    u = request.user
    profile_row = {
        "name": u.display_name,
        "email": u.email,
        "phone": u.phone,
        "role": u.role,
        "status": u.account_status,
    }
    ctx = _admin_ctx(request, "My Profile", "Administrator profile and preferences.", url_name="admin_portal:profile", extra={
        "profile": profile_row,
        "profile_image_url": reverse("profile_image", args=[u.pk]) if u.profile_image else None,
    })
    return render(request, "admin_portal/profile.html", ctx)