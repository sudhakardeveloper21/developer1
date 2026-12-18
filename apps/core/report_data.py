"""Report rows from live records. Clients only see their own data."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from apps.accounts.access import get_client_profile, get_user_organization
from apps.accounts.models import ClientProfile, EmployeeProfile
from apps.core.models import PaymentRecord, Subscription
from apps.orders.models import Deliverable, Order
from apps.tasks.models import Task


def _dates(request):
    return request.GET.get("from", ""), request.GET.get("to", ""), request.GET.get("status", "")


def _in_range(qs, field, start, end):
    if start:
        qs = qs.filter(**{f"{field}__date__gte": start})
    if end:
        qs = qs.filter(**{f"{field}__date__lte": end})
    return qs


def client_report(user, kind: str, request) -> dict:
    profile = get_client_profile(user)
    start, end, status = _dates(request)
    if profile is None:
        return {"title": "Report", "rows": [], "totals": {}, "demo": False, "owner": ""}
    tasks = _in_range(Task.objects.filter(client=profile), "created_at", start, end)
    orders = _in_range(Order.objects.filter(client=profile), "created_at", start, end)
    payments = _in_range(PaymentRecord.objects.filter(client=profile), "created_at", start, end)
    if status:
        tasks = tasks.filter(status=status)
        orders = orders.filter(order_status=status)
        payments = payments.filter(status=status)
    subscriptions = Subscription.objects.filter(client=profile)
    deliverables = Deliverable.objects.filter(order__client=profile, client_visible=True)
    titles = {
        "monthly": "Monthly work summary",
        "tasks": "Task progress report",
        "orders": "Order progress report",
        "deliverables": "Completed deliverables report",
        "usage": "Subscription usage report",
        "payments": "Payment statement",
        "outstanding": "Outstanding balance report",
    }
    rows = []
    if kind in {"monthly", "tasks"}:
        rows = [{"id": t.public_id, "name": t.title, "status": t.status, "date": t.created_at.date().isoformat()} for t in tasks[:200]]
    elif kind == "orders":
        rows = [{"id": o.public_id, "name": o.title or o.package_snapshot_name, "status": o.lifecycle_stage or o.workflow_stage, "date": o.created_at.date().isoformat()} for o in orders[:200]]
    elif kind == "deliverables":
        rows = [{"id": d.public_id, "name": d.title, "status": d.release_status, "date": d.created_at.date().isoformat()} for d in deliverables[:200]]
    elif kind == "usage":
        rows = [{"id": s.public_id, "name": s.package_snapshot_name or s.package.name, "status": s.status, "date": str(s.start_date or "")} for s in subscriptions]
    else:
        rows = [
            {
                "id": p.public_id,
                "name": p.method or "Manual",
                "status": p.status,
                "date": p.created_at.date().isoformat(),
                "amount": str(p.amount),
                "received": str(p.amount_received),
                "outstanding": str(max(p.amount - p.amount_received, Decimal("0"))),
            }
            for p in payments[:200]
        ]
        if kind == "outstanding":
            rows = [row for row in rows if Decimal(row["outstanding"]) > 0]
    billed = payments.aggregate(t=Sum("amount"))["t"] or Decimal("0")
    received = payments.aggregate(t=Sum("amount_received"))["t"] or Decimal("0")
    return {
        "title": titles.get(kind, "Report"),
        "rows": rows,
        "totals": {
            "records": len(rows),
            "billed": str(billed),
            "received": str(received),
            "outstanding": str(max(billed - received, Decimal("0"))),
            "tasks": tasks.count(),
            "orders": orders.count(),
        },
        "demo": profile.user.email.endswith("@demo.contentclub.example"),
        "owner": profile.company_name,
        "period": f"{start or 'start'} to {end or timezone.localdate().isoformat()}",
        "generated": timezone.localdate().isoformat(),
    }


def admin_report(user, kind: str, request) -> dict:
    org = get_user_organization(user)
    start, end, status = _dates(request)
    if org is None:
        return {"title": "Report", "rows": [], "totals": {}, "demo": False, "owner": ""}
    titles = {
        "clients": "Client report",
        "subscriptions": "Subscription report",
        "orders": "Order report",
        "tasks": "Task report",
        "revenue": "Revenue report",
        "payments": "Payment report",
        "outstanding": "Outstanding payments report",
        "workload": "Employee workload report",
    }
    rows = []
    if kind == "clients":
        qs = ClientProfile.objects.filter(organization=org)
        rows = [{"id": c.public_id, "name": c.company_name, "status": c.user.account_status, "date": ""} for c in qs]
    elif kind == "subscriptions":
        qs = Subscription.objects.filter(organization=org).select_related("client", "package")
        if status:
            qs = qs.filter(status=status)
        rows = [{"id": s.public_id, "name": s.client.company_name, "status": s.status, "date": str(s.period_end or "")} for s in qs]
    elif kind == "orders":
        qs = _in_range(Order.objects.filter(organization=org), "created_at", start, end)
        if status:
            qs = qs.filter(order_status=status)
        rows = [{"id": o.public_id, "name": o.client.company_name, "status": o.lifecycle_stage or o.workflow_stage, "date": o.created_at.date().isoformat()} for o in qs[:300]]
    elif kind == "tasks":
        qs = _in_range(Task.objects.filter(organization=org), "created_at", start, end)
        if status:
            qs = qs.filter(status=status)
        rows = [{"id": t.public_id, "name": t.title, "status": t.status, "date": t.created_at.date().isoformat()} for t in qs[:300]]
    elif kind == "workload":
        for emp in EmployeeProfile.objects.filter(organization=org).select_related("user"):
            count = Task.objects.filter(assigned_employee=emp).exclude(status="completed").count()
            rows.append({"id": emp.public_id, "name": emp.user.get_full_name(), "status": str(count), "date": ""})
    else:
        qs = _in_range(PaymentRecord.objects.filter(organization=org), "created_at", start, end)
        if status:
            qs = qs.filter(status=status)
        rows = [
            {
                "id": p.public_id,
                "name": p.client.company_name,
                "status": p.status,
                "date": p.created_at.date().isoformat(),
                "amount": str(p.amount),
                "received": str(p.amount_received),
                "outstanding": str(max(p.amount - p.amount_received, Decimal("0"))),
            }
            for p in qs[:300]
        ]
        if kind == "outstanding":
            rows = [row for row in rows if Decimal(row["outstanding"]) > 0]
    payments = PaymentRecord.objects.filter(organization=org)
    billed = payments.aggregate(t=Sum("amount"))["t"] or Decimal("0")
    received = payments.aggregate(t=Sum("amount_received"))["t"] or Decimal("0")
    return {
        "title": titles.get(kind, "Report"),
        "rows": rows,
        "totals": {"records": len(rows), "billed": str(billed), "received": str(received), "outstanding": str(max(billed - received, Decimal("0")))},
        "demo": org.name == "Content Club Demo",
        "owner": org.name,
        "period": f"{start or 'start'} to {end or timezone.localdate().isoformat()}",
        "generated": timezone.localdate().isoformat(),
    }
