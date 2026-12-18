"""Update, status, assignment and extended CRM operations."""

from __future__ import annotations

from datetime import date

from django.db import transaction
from django.utils import timezone

from apps.accounts.access import get_user_organization, user_can_access_order, user_can_access_task
from apps.accounts.invitation import create_invitation, send_invitation_email
from apps.accounts.models import (
    AccountInvitation,
    AccountStatus,
    AdministratorProfile,
    ClientProfile,
    EmployeeProfile,
    User,
    UserRole,
)
from apps.core.models import (
    ActivityEvent,
    ActivityLog,
    Attachment,
    Contract,
    InAppNotification,
    Lead,
    LeadStatus,
    Organization,
    Package,
    PaymentRecord,
    PaymentStatus,
    SequenceCounter,
    Service,
)
from apps.crm.services import _public_id
from apps.orders.models import Order, OrderStatusHistory
from apps.orders.workflow import transition_order
from apps.tasks.models import Task, TaskAssignmentHistory, TaskStatus, TaskStatusHistory


def _org(actor) -> Organization:
    org = get_user_organization(actor)
    if org is None:
        raise ValueError("Organization not found.")
    return org


def _user_in_org(user: User, org: Organization) -> bool:
    if hasattr(user, "administrator_profile"):
        return user.administrator_profile.organization_id == org.id
    if hasattr(user, "employee_profile"):
        return user.employee_profile.organization_id == org.id
    if hasattr(user, "client_profile"):
        return user.client_profile.organization_id == org.id
    return False


@transaction.atomic
def set_account_active(*, actor, user_id, active: bool):
    org = _org(actor)
    user = User.objects.get(pk=user_id)
    if not _user_in_org(user, org):
        raise PermissionError("Cross-organization denied.")
    if user.role == UserRole.SUPER_ADMIN and not active:
        raise PermissionError("Cannot deactivate Super Admin.")
    from apps.crm.services import set_user_active

    set_user_active(actor, user_id, active=active)
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.USER_STATUS_CHANGED,
        message=f"{user.email} → {'active' if active else 'inactive'}",
    )
    from apps.core.models import NotificationType
    from apps.core.notifications.service import notify as notify_one

    notify_one(
        recipient=user,
        organization=org,
        notification_type=NotificationType.ACCOUNT,
        title="Account status updated",
        message=f"Your account is now {'active' if active else 'inactive'}.",
        dedupe_key=f"account-status-{user.pk}-{'1' if active else '0'}",
        send_email=True,
        email_template="account_status",
        email_subject="Content Club — account status update",
    )


@transaction.atomic
def resend_invitation(*, actor, user_id):
    org = _org(actor)
    user = User.objects.get(pk=user_id)
    if user.account_status == AccountStatus.ACTIVE:
        raise ValueError("Account is already active.")
    purpose = AccountInvitation.Purpose.EMPLOYEE
    if hasattr(user, "client_profile"):
        if user.client_profile.organization_id != org.id:
            raise PermissionError("Denied.")
        purpose = AccountInvitation.Purpose.CLIENT
    elif hasattr(user, "administrator_profile"):
        if user.administrator_profile.organization_id != org.id:
            raise PermissionError("Denied.")
        purpose = AccountInvitation.Purpose.ADMIN
    elif hasattr(user, "employee_profile"):
        if user.employee_profile.organization_id != org.id:
            raise PermissionError("Denied.")
    else:
        raise ValueError("Unknown profile type.")
    inv = create_invitation(user=user, invited_by=actor, purpose=purpose)
    if not send_invitation_email(inv):
        raise RuntimeError("Invitation email could not be sent.")


@transaction.atomic
def update_client_profile(*, actor, client_public_id: str, **fields):
    org = _org(actor)
    profile = ClientProfile.objects.select_related("user").get(organization=org, public_id=client_public_id)
    user = profile.user
    if "first_name" in fields:
        user.first_name = fields["first_name"]
    if "last_name" in fields:
        user.last_name = fields["last_name"]
    if "phone" in fields:
        user.phone = fields["phone"]
    user.save()
    for key in ("company_name", "industry", "city", "notes", "website"):
        if key in fields:
            setattr(profile, key, fields[key])
    if "account_manager_id" in fields:
        am_id = fields["account_manager_id"]
        profile.assigned_account_manager = (
            EmployeeProfile.objects.filter(organization=org, public_id=am_id).first() if am_id else None
        )
    profile.save()
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.CLIENT_UPDATED,
        message=profile.public_id,
    )
    return profile


@transaction.atomic
def update_employee_profile(*, actor, employee_public_id: str, **fields):
    org = _org(actor)
    profile = EmployeeProfile.objects.select_related("user").get(organization=org, public_id=employee_public_id)
    user = profile.user
    if "role" in fields and fields["role"]:
        if fields["role"] == UserRole.SUPER_ADMIN:
            raise PermissionError("Invalid role.")
        user.role = fields["role"]
    for key in ("first_name", "last_name", "phone"):
        if key in fields:
            setattr(user, key, fields[key])
    user.save()
    for key in ("department", "designation", "work_location"):
        if key in fields:
            setattr(profile, key, fields[key])
    profile.save()
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.EMPLOYEE_UPDATED,
        message=profile.public_id,
    )
    return profile


@transaction.atomic
def update_administrator_profile(*, actor, admin_user_id, **fields):
    org = _org(actor)
    profile = AdministratorProfile.objects.select_related("user").get(organization=org, user_id=admin_user_id)
    user = profile.user
    if user.role == UserRole.SUPER_ADMIN and actor.pk != user.pk and actor.role != UserRole.SUPER_ADMIN:
        raise PermissionError("Cannot edit Super Admin.")
    if "department" in fields:
        profile.department = fields["department"]
    for key in ("first_name", "last_name", "phone"):
        if key in fields and fields[key] is not None:
            setattr(user, key, fields[key])
    user.save()
    profile.save()
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.ROLE_CHANGED,
        message=user.email,
    )
    return profile


@transaction.atomic
def update_service(*, actor, service_slug: str, **fields):
    org = _org(actor)
    service = Service.objects.get(slug=service_slug)
    if "name" in fields and fields["name"]:
        service.name = fields["name"]
    if "description" in fields:
        service.description = fields["description"] or ""
    if "status" in fields and fields["status"]:
        service.status = fields["status"]
    service.save()
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.SERVICE_UPDATED,
        message=service.slug,
    )
    return service


@transaction.atomic
def update_package(*, actor, package_slug: str, **fields):
    org = _org(actor)
    package = Package.objects.select_related("service").get(slug=package_slug)
    if "name" in fields and fields["name"]:
        package.name = fields["name"]
    if "description" in fields:
        package.description = fields["description"] or ""
    if "status" in fields and fields["status"]:
        package.status = fields["status"]
    if "base_price" in fields and fields["base_price"] not in (None, ""):
        package.base_price = fields["base_price"]
    for key in (
        "short_description",
        "billing_type",
        "billing_interval",
        "badge",
        "cta_text",
        "terms",
        "pricing_note",
        "publication_status",
    ):
        if key in fields and fields[key] is not None:
            setattr(package, key, fields[key])
    for key in ("gst_rate", "promotional_price", "compare_at_price"):
        if key in fields and fields[key] not in (None, ""):
            setattr(package, key, fields[key])
    for key in ("turnaround_days", "revisions_included", "ai_credit_budget", "sort_order", "subscription_months", "task_allowance", "order_allowance"):
        if key in fields and fields[key] not in (None, ""):
            setattr(package, key, int(fields[key]))
    if "featured" in fields:
        package.featured = str(fields["featured"]).lower() in {"1", "true", "on", "yes"}
    if "homepage_visible" in fields:
        package.homepage_visible = str(fields["homepage_visible"]).lower() in {"1", "true", "on", "yes"}
    if fields.get("publication_status") == "archived":
        from django.utils import timezone

        package.archived_at = timezone.now()
        package.homepage_visible = False
        package.status = "inactive"
    elif fields.get("publication_status") == "published":
        package.archived_at = None
        package.status = "active"
    package.save()
    lines = fields.get("deliverables")
    if lines is not None:
        from apps.core.models import PackageDeliverable

        PackageDeliverable.objects.filter(package=package).delete()
        for index, text in enumerate(lines):
            text = text.strip()
            if text:
                PackageDeliverable.objects.create(package=package, text=text, sort_order=index)
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.PACKAGE_UPDATED,
        message=package.slug,
    )
    return package


@transaction.atomic
def update_contract(*, actor, contract_public_id: str, **fields):
    org = _org(actor)
    contract = Contract.objects.get(organization=org, public_id=contract_public_id)
    for key in ("title", "notes", "status"):
        if key in fields and fields[key] is not None:
            setattr(contract, key, fields[key])
    if "value" in fields and fields["value"] is not None:
        contract.value = fields["value"]
    contract.save()
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.CONTRACT_UPDATED,
        message=contract.public_id,
    )
    return contract


@transaction.atomic
def update_order_fields(
    *,
    actor,
    order_public_id: str,
    priority: str | None = None,
    requirements: str | None = None,
    account_manager_id: str | None = None,
    start_date: date | None = None,
    expected_delivery_date: date | None = None,
):
    org = _org(actor)
    order = Order.objects.select_related("client").get(organization=org, public_id=order_public_id)
    if not user_can_access_order(actor, order):
        raise PermissionError("Denied.")
    if priority:
        order.priority = priority
    if requirements is not None:
        order.requirements = requirements
    if start_date is not None:
        order.start_date = start_date
    if expected_delivery_date is not None:
        order.expected_delivery_date = expected_delivery_date
    if account_manager_id is not None:
        order.assigned_account_manager = (
            EmployeeProfile.objects.filter(organization=org, public_id=account_manager_id).first()
            if account_manager_id
            else None
        )
    order.save()
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.ORDER_UPDATED, message=order.public_id)
    return order


@transaction.atomic
def advance_order(*, actor, order_public_id: str, to_stage: str, note: str = ""):
    org = _org(actor)
    order = Order.objects.get(organization=org, public_id=order_public_id)
    if not user_can_access_order(actor, order):
        raise PermissionError("Denied.")
    order = transition_order(order=order, actor=actor, to_stage=to_stage, note=note)
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.ORDER_UPDATED, message=f"{order.public_id} → {to_stage}")
    from django.conf import settings

    from apps.core.models import NotificationType
    from apps.core.notifications.service import notify as notify_one

    base = settings.APP_URL.rstrip("/")
    client_user = order.client.user
    public_note = note if actor.role != UserRole.CLIENT else ""
    notify_one(
        recipient=client_user,
        organization=org,
        notification_type=NotificationType.ORDER,
        title=f"Order {order.public_id} updated",
        message=f"Status is now {to_stage}.{(' ' + public_note) if public_note else ''}",
        action_url=f"{base}/client/orders/{order.public_id}/",
        related_public_id=order.public_id,
        dedupe_key=f"order-stage-{order.public_id}-{to_stage}",
        send_email=True,
        email_template="order_update",
        email_subject=f"Order {order.public_id} — {to_stage}",
        email_context={"order_id": order.public_id, "stage": to_stage},
    )
    from apps.orders.models import OrderWorkflowStage

    if to_stage == OrderWorkflowStage.COMPLETED:

        def _completed():
            from apps.crm.notify_hooks import notify_order_completed

            notify_order_completed(order=order, organization=org)

        transaction.on_commit(_completed)
    return order


@transaction.atomic
def update_task_fields(
    *,
    actor,
    task_public_id: str,
    title: str | None = None,
    description: str | None = None,
    internal_notes: str | None = None,
    priority: str | None = None,
    due_date: date | None = None,
    employee_public_id: str | None = None,
    status: str | None = None,
):
    org = _org(actor)
    task = Task.objects.select_related("assigned_employee").get(organization=org, public_id=task_public_id)
    if not user_can_access_task(actor, task):
        raise PermissionError("Denied.")
    if title:
        task.title = title
    if description is not None:
        task.description = description
    if internal_notes is not None and actor.role != UserRole.CLIENT:
        task.internal_notes = internal_notes
    if priority:
        task.priority = priority
    if due_date is not None:
        task.expected_delivery_date = due_date
    reassigned_employee = None
    if employee_public_id is not None:
        prev = task.assigned_employee_id
        employee = (
            EmployeeProfile.objects.filter(organization=org, public_id=employee_public_id).first()
            if employee_public_id
            else None
        )
        task.assigned_employee = employee
        if prev != (employee.id if employee else None):
            TaskAssignmentHistory.objects.create(
                task=task,
                from_employee_id=prev,
                to_employee=employee,
                actor=actor,
            )
            if employee:
                reassigned_employee = employee
    if status and status != task.status:
        old = task.status
        task.status = status
        TaskStatusHistory.objects.create(task=task, from_status=old, to_status=status, actor=actor)
    task.save()
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.TASK_UPDATED, message=task.public_id)
    if reassigned_employee:

        def _notify():
            from apps.crm.notify_hooks import notify_task_assigned

            notify_task_assigned(
                task=task,
                employee=reassigned_employee,
                organization=org,
                reassignment=True,
            )

        transaction.on_commit(_notify)
    return task


@transaction.atomic
def create_client_submitted_task(*, actor, order_public_id: str, title: str, description: str, **extra):
    """Client-facing task submission — no internal notes."""
    from apps.accounts.access import get_client_profile

    profile = get_client_profile(actor)
    if profile is None:
        raise PermissionError("Clients only.")
    order = Order.objects.select_related("service").get(organization=profile.organization, public_id=order_public_id, client=profile)
    task = Task.objects.create(
        public_id=_public_id("TSK", f"task-{profile.organization_id}"),
        organization=profile.organization,
        order=order,
        client=profile,
        title=title,
        description=description,
        service=order.service,
        priority=extra.get("priority", "medium"),
        content_type=extra.get("content_type", ""),
        expected_delivery_date=extra.get("expected_delivery_date"),
        status=TaskStatus.SUBMITTED,
        created_by=actor,
    )
    TaskStatusHistory.objects.create(task=task, from_status="", to_status=TaskStatus.SUBMITTED, actor=actor)
    ActivityLog.objects.create(organization=profile.organization, actor=actor, event=ActivityEvent.TASK_CREATED, message=task.public_id)
    from apps.core.models import NotificationType
    from apps.core.notifications.service import notify as notify_one
    from django.conf import settings

    action = f"{settings.APP_URL.rstrip('/')}/admin-portal/tasks/{task.public_id}/"
    notify_org_admins(
        profile.organization,
        actor,
        f"New client task {task.public_id}",
        task.title,
        notification_type=NotificationType.TASK,
        related_public_id=task.public_id,
        action_url=action,
        dedupe_key=f"admin-client-task-{task.public_id}",
        send_email=True,
        email_subject=f"Client task submitted — {task.public_id}",
    )
    notify_one(
        recipient=actor,
        organization=profile.organization,
        notification_type=NotificationType.TASK,
        title="Task submitted",
        message=f"We received your task {task.public_id}.",
        action_url=f"{settings.APP_URL.rstrip('/')}/client/tasks/{task.public_id}/",
        related_public_id=task.public_id,
        dedupe_key=f"client-task-confirm-{task.public_id}",
        send_email=True,
        email_template="task_update",
        email_subject=f"Task {task.public_id} submitted",
    )
    return task


@transaction.atomic
def client_task_review_action(*, actor, task_public_id: str, action: str, note: str = ""):
    from apps.accounts.access import get_client_profile

    profile = get_client_profile(actor)
    if profile is None:
        raise PermissionError("Clients only.")
    task = Task.objects.select_related("order").get(
        organization=profile.organization, client=profile, public_id=task_public_id
    )
    if task.status != TaskStatus.REVIEW:
        raise ValueError("Task is not in client review.")
    if action == "approve":
        old = task.status
        task.status = TaskStatus.COMPLETED
        TaskStatusHistory.objects.create(task=task, from_status=old, to_status=task.status, actor=actor)
    elif action == "revision":
        old = task.status
        task.status = TaskStatus.IN_PRODUCTION
        if note:
            task.description = f"{task.description}\n\n[Client revision] {note}".strip()
        TaskStatusHistory.objects.create(task=task, from_status=old, to_status=task.status, actor=actor)
    else:
        raise ValueError("Unknown action.")
    task.save()
    ActivityLog.objects.create(
        organization=profile.organization,
        actor=actor,
        event=ActivityEvent.TASK_UPDATED,
        message=f"{task.public_id} client {action}",
    )
    return task


def notify_org_admins(org: Organization, actor, title: str, message: str, **kwargs):
    from apps.core.models import NotificationType
    from apps.core.notifications.service import notify

    admins = User.objects.filter(administrator_profile__organization=org, is_active=True)
    for user in admins:
        notify(
            recipient=user,
            organization=org,
            notification_type=kwargs.get("notification_type", NotificationType.SYSTEM),
            title=title,
            message=message,
            action_url=kwargs.get("action_url", ""),
            related_public_id=kwargs.get("related_public_id", ""),
            dedupe_key=kwargs.get("dedupe_key", ""),
            send_email=kwargs.get("send_email", False),
            email_subject=kwargs.get("email_subject"),
            email_context=kwargs.get("email_context"),
        )


@transaction.atomic
def create_lead(*, actor, name: str, email: str = "", phone: str = "", company: str = "", source: str = ""):
    org = _org(actor)
    lead = Lead.objects.create(
        public_id=_public_id("LED", f"lead-{org.id}"),
        organization=org,
        name=name,
        email=email,
        phone=phone,
        company=company,
        source=source,
        created_by=actor,
    )
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.LEAD_CREATED, message=lead.public_id)
    return lead


@transaction.atomic
def update_lead(*, actor, lead_public_id: str, **fields):
    org = _org(actor)
    lead = Lead.objects.get(organization=org, public_id=lead_public_id)
    for key in ("name", "email", "phone", "company", "source", "notes", "status"):
        if key in fields and fields[key] is not None:
            setattr(lead, key, fields[key])
    if "assigned_user_id" in fields:
        uid = fields["assigned_user_id"]
        lead.assigned_to = User.objects.filter(pk=uid).first() if uid else None
    lead.save()
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.LEAD_UPDATED,
        message=lead.public_id,
    )
    return lead


@transaction.atomic
def create_payment_record(*, actor, order_public_id: str, amount, method: str = "", due_date=None, notes: str = ""):
    org = _org(actor)
    order = Order.objects.select_related("client").get(organization=org, public_id=order_public_id)
    if not user_can_access_order(actor, order):
        raise PermissionError("Denied.")
    payment = PaymentRecord.objects.create(
        public_id=_public_id("PAY", f"pay-{org.id}"),
        organization=org,
        order=order,
        client=order.client,
        amount=amount,
        status=PaymentStatus.PENDING,
        method=method,
        due_date=due_date,
        notes=notes,
        created_by=actor,
    )
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.PAYMENT_RECORDED, message=payment.public_id)
    return payment


@transaction.atomic
def record_payment_manually(
    *,
    actor,
    payment_public_id: str,
    reference: str = "",
    amount_received=None,
    method: str = "",
    notes: str = "",
    payment_date: str = "",
    gst_amount=None,
    base_amount=None,
    proof=None,
    mark_overdue: bool = False,
):
    org = _org(actor)
    payment = PaymentRecord.objects.get(organization=org, public_id=payment_public_id)
    if payment.status in {PaymentStatus.REFUNDED, PaymentStatus.CANCELLED, PaymentStatus.WAIVED}:
        raise ValueError("This payment can no longer be recorded.")
    from datetime import datetime
    from decimal import Decimal

    payment.reference = (reference or payment.reference)[:120]
    if method:
        payment.method = method[:64]
    if notes:
        payment.notes = notes
    if base_amount not in (None, ""):
        payment.base_amount = Decimal(str(base_amount))
    if gst_amount not in (None, ""):
        payment.gst_amount = Decimal(str(gst_amount))
        payment.amount = payment.base_amount + payment.gst_amount
    if amount_received not in (None, ""):
        payment.amount_received = Decimal(str(amount_received))
    elif Decimal(str(payment.amount_received or 0)) <= 0:
        payment.amount_received = payment.amount
    if proof:
        payment.proof_file = proof
    if payment_date:
        payment.recorded_at = timezone.make_aware(datetime.strptime(payment_date, "%Y-%m-%d"))
    if mark_overdue and payment.amount_received < payment.amount:
        payment.status = PaymentStatus.OVERDUE
    elif payment.amount_received < payment.amount:
        payment.status = PaymentStatus.PARTIAL
    else:
        payment.status = PaymentStatus.RECORDED
        payment.recorded_at = payment.recorded_at or timezone.now()
    payment.save()
    return payment


@transaction.atomic
def create_contract(*, actor, client_public_id: str, title: str, value=0, start_date=None, end_date=None, notes: str = ""):
    org = _org(actor)
    client = ClientProfile.objects.get(organization=org, public_id=client_public_id)
    return Contract.objects.create(
        public_id=_public_id("CTR", f"ctr-{org.id}"),
        organization=org,
        client=client,
        title=title,
        value=value,
        start_date=start_date,
        end_date=end_date,
        notes=notes,
        created_by=actor,
    )


@transaction.atomic
def mark_notification_read(*, user, notification_id):
    org = get_user_organization(user)
    note = InAppNotification.objects.get(pk=notification_id, recipient=user, organization=org)
    if note.read_at is None:
        note.read_at = timezone.now()
        note.save(update_fields=["read_at"])
    return note


@transaction.atomic
def mark_all_notifications_read(*, user):
    org = get_user_organization(user)
    if org is None:
        return 0
    return InAppNotification.objects.filter(organization=org, recipient=user, read_at__isnull=True).update(
        read_at=timezone.now()
    )


@transaction.atomic
def soft_delete_attachment(*, actor, attachment_id):
    org = _org(actor)
    attachment = Attachment.objects.get(pk=attachment_id, organization=org, deleted_at__isnull=True)
    from apps.core.files.service import user_can_download_attachment

    if not user_can_download_attachment(actor, attachment):
        raise PermissionError("Denied.")
    attachment.deleted_at = timezone.now()
    attachment.save(update_fields=["deleted_at"])
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.FILE_REMOVED,
        message=attachment.original_filename[:120],
    )
    return attachment