"""Leads, payments, contracts, notifications and activity lists."""

from __future__ import annotations

from apps.accounts.access import get_user_organization
from apps.core.models import ActivityLog, Contract, InAppNotification, Lead, PaymentRecord


def leads_for_user(user):
    org = get_user_organization(user)
    if org is None:
        return []
    rows = []
    for lead in Lead.objects.filter(organization=org).select_related("assigned_to")[:1000]:
        rows.append(
            {
                "id": lead.public_id,
                "name": lead.name,
                "company": lead.company,
                "email": lead.email,
                "status": lead.status,
                "source": lead.source,
            }
        )
    return rows


def lead_detail(user, public_id: str) -> dict | None:
    org = get_user_organization(user)
    lead = Lead.objects.filter(organization=org, public_id=public_id).select_related("assigned_to").first()
    if lead is None:
        return None
    return {
        "id": lead.public_id,
        "name": lead.name,
        "email": lead.email,
        "phone": lead.phone,
        "company": lead.company,
        "status": lead.status,
        "source": lead.source,
        "notes": lead.notes,
        "created_at": lead.created_at.strftime("%Y-%m-%d"),
        "assigned_to": lead.assigned_to.display_name if lead.assigned_to_id else "",
    }


def payments_for_user(user):
    org = get_user_organization(user)
    if org is None:
        return []
    rows = []
    for p in PaymentRecord.objects.filter(organization=org).select_related("client__user", "order")[:1000]:
        rows.append(
            {
                "id": p.public_id,
                "client_name": p.client.company_name,
                "order_id": p.order.public_id if p.order_id else "",
                "amount": p.amount,
                "status": p.status,
                "due_date": p.due_date.isoformat() if p.due_date else "",
            }
        )
    return rows


def payment_detail(user, public_id: str) -> dict | None:
    org = get_user_organization(user)
    p = PaymentRecord.objects.filter(organization=org, public_id=public_id).select_related("client", "order").first()
    if p is None:
        return None
    return {
        "id": p.public_id,
        "order_id": p.order.public_id if p.order_id else "",
        "client_name": p.client.company_name,
        "amount": p.amount,
        "base_amount": p.base_amount,
        "gst_amount": p.gst_amount,
        "amount_received": p.amount_received,
        "status": p.status,
        "method": p.method,
        "reference": p.reference,
        "paid_date": p.recorded_at.strftime("%Y-%m-%d") if p.recorded_at else "",
        "due_date": p.due_date.isoformat() if p.due_date else "",
        "notes": p.notes,
        "has_proof": bool(p.proof_file),
    }


def contracts_for_user(user):
    org = get_user_organization(user)
    if org is None:
        return []
    rows = []
    for c in Contract.objects.filter(organization=org).select_related("client")[:1000]:
        rows.append(
            {
                "id": c.public_id,
                "client_name": c.client.company_name,
                "title": c.title,
                "value": c.value,
                "status": c.status,
                "end_date": c.end_date.isoformat() if c.end_date else "",
            }
        )
    return rows


def contract_detail(user, public_id: str) -> dict | None:
    org = get_user_organization(user)
    c = Contract.objects.filter(organization=org, public_id=public_id).select_related("client").first()
    if c is None:
        return None
    return {
        "id": c.public_id,
        "title": c.title,
        "client_name": c.client.company_name,
        "value": c.value,
        "status": c.status,
        "document_status": c.document_status,
        "start_date": c.start_date.isoformat() if c.start_date else "",
        "end_date": c.end_date.isoformat() if c.end_date else "",
        "notes": c.notes,
    }


def notifications_for_user(user, workspace: str = "admin"):
    org = get_user_organization(user)
    if org is None:
        return []
    qs = InAppNotification.objects.filter(organization=org, recipient=user)
    if workspace:
        qs = qs.filter(workspace=workspace)
    rows = []
    for n in qs[:500]:
        rows.append(
            {
                "id": str(n.id),
                "title": n.title,
                "workspace": n.workspace,
                "time": n.created_at.strftime("%Y-%m-%d %H:%M"),
                "read": bool(n.read_at),
            }
        )
    return rows


def notification_detail(user, notification_id: str) -> dict | None:
    org = get_user_organization(user)
    n = InAppNotification.objects.filter(organization=org, recipient=user, pk=notification_id).first()
    if n is None:
        return None
    return {
        "id": str(n.id),
        "title": n.title,
        "message": n.message,
        "workspace": n.workspace,
        "time": n.created_at.strftime("%Y-%m-%d %H:%M"),
        "read": bool(n.read_at),
    }


def activity_logs_for_user(user):
    org = get_user_organization(user)
    if org is None:
        return []
    logs = ActivityLog.objects.filter(organization=org).select_related("actor")[:500]
    rows = []
    for log in logs:
        rows.append(
            {
                "id": str(log.id)[:8],
                "actor": log.actor.display_name if log.actor_id else "System",
                "action": log.message or log.get_event_display(),
                "target": log.event,
                "timestamp": log.created_at.strftime("%Y-%m-%d %H:%M"),
            }
        )
    return rows