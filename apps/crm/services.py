"""Create and manage CRM records (PostgreSQL)."""

from __future__ import annotations

import secrets

from django.db import transaction

from apps.accounts.access import get_user_organization
from apps.accounts.invitation import AccountInvitation, create_invitation, send_invitation_email
from apps.accounts.models import (
    AccountStatus,
    AdministratorProfile,
    ClientProfile,
    EmployeeProfile,
    User,
    UserRole,
)
from apps.core.models import ActivityEvent, ActivityLog, Organization, Package, SequenceCounter, Service
from apps.orders.models import Order, OrderStatusHistory, OrderWorkflowStage
from apps.tasks.models import Task, TaskStatus


def _public_id_taken(value: str) -> bool:
    from apps.accounts.models import ClientProfile, EmployeeProfile
    from apps.core.models import Contract, Lead, PaymentRecord, Subscription, SubscriptionApplication
    from apps.orders.models import Order
    from apps.tasks.models import Task

    models = (ClientProfile, EmployeeProfile, Contract, Lead, PaymentRecord, Subscription, SubscriptionApplication, Order, Task)
    return any(model.objects.filter(public_id=value).exists() for model in models)


def _public_id(prefix: str, counter: str) -> str:
    for _ in range(100):
        n = SequenceCounter.next_value(counter)
        candidate = f"{prefix}-{n:04d}"
        if not _public_id_taken(candidate):
            return candidate
    raise RuntimeError(f"Could not allocate a unique id for {prefix}")


def _split_name(full_name: str) -> tuple[str, str]:
    parts = (full_name or "").strip().split(maxsplit=1)
    if not parts:
        return "", ""
    if len(parts) == 1:
        return parts[0], ""
    return parts[0], parts[1]


@transaction.atomic
def create_administrator(*, actor, full_name: str, email: str, phone: str, department: str, admin_role: str):
    org = get_user_organization(actor)
    if org is None:
        raise ValueError("Organization not found for actor.")
    if actor.role != UserRole.SUPER_ADMIN and not actor.is_superuser:
        raise PermissionError("Only Super Admin can create administrators.")
    if admin_role == UserRole.SUPER_ADMIN:
        raise PermissionError("Cannot create Super Admin via this form.")
    role = UserRole.STUDIO_MANAGER
    first, last = _split_name(full_name)
    email = User.objects.normalize_email(email).lower()
    if User.objects.filter(email__iexact=email).exists():
        raise ValueError("An account with this email already exists.")
    user = User.objects.create_user(
        email=email,
        password=secrets.token_urlsafe(24),
        first_name=first,
        last_name=last,
        phone=phone or "",
        role=role,
        account_status=AccountStatus.PENDING,
        is_active=False,
    )
    user.set_unusable_password()
    user.save(update_fields=["password"])
    AdministratorProfile.objects.create(
        user=user,
        organization=org,
        department=department or "",
        administrator_role=admin_role or "",
    )
    inv = create_invitation(user=user, invited_by=actor, purpose=AccountInvitation.Purpose.ADMIN)
    if not send_invitation_email(inv):
        raise RuntimeError("Invitation email could not be sent.")
    ActivityLog.objects.create(
        organization=org,
        actor=actor,
        event=ActivityEvent.ADMINISTRATOR_CREATED,
        message=f"Administrator invited: {email}",
    )
    return user


@transaction.atomic
def create_employee(*, actor, first_name: str, last_name: str, email: str, phone: str, role: str, department: str, designation: str):
    org = get_user_organization(actor)
    if org is None:
        raise ValueError("Organization not found.")
    if role not in {
        UserRole.STUDIO_MANAGER,
        UserRole.SALES_EXECUTIVE,
        UserRole.ACCOUNT_MANAGER,
        UserRole.PRODUCER,
        UserRole.QUALITY_ANALYST,
    }:
        raise ValueError("Invalid employee role.")
    email = User.objects.normalize_email(email).lower()
    if User.objects.filter(email__iexact=email).exists():
        raise ValueError("Duplicate email.")
    user = User.objects.create_user(
        email=email,
        password=secrets.token_urlsafe(24),
        first_name=first_name,
        last_name=last_name,
        phone=phone or "",
        role=role,
        account_status=AccountStatus.PENDING,
        is_active=False,
    )
    user.set_unusable_password()
    user.save(update_fields=["password"])
    EmployeeProfile.objects.create(
        user=user,
        organization=org,
        public_id=_public_id("EMP", f"employee-{org.id}"),
        department=department or "",
        designation=designation or "",
    )
    inv = create_invitation(user=user, invited_by=actor, purpose=AccountInvitation.Purpose.EMPLOYEE)
    if not send_invitation_email(inv):
        raise RuntimeError("Invitation email could not be sent.")
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.EMPLOYEE_CREATED, message=email)
    return user


@transaction.atomic
def create_client(
    *,
    actor,
    first_name: str,
    last_name: str,
    email: str,
    phone: str,
    company_name: str,
    account_manager_id=None,
    **profile_fields,
):
    org = get_user_organization(actor)
    if org is None:
        raise ValueError("Organization not found.")
    email = User.objects.normalize_email(email).lower()
    if User.objects.filter(email__iexact=email).exists():
        raise ValueError("Duplicate email.")
    user = User.objects.create_user(
        email=email,
        password=secrets.token_urlsafe(24),
        first_name=first_name,
        last_name=last_name,
        phone=phone or "",
        role=UserRole.CLIENT,
        account_status=AccountStatus.PENDING,
        is_active=False,
    )
    user.set_unusable_password()
    user.save(update_fields=["password"])
    am = None
    if account_manager_id:
        am = EmployeeProfile.objects.filter(organization=org, public_id=account_manager_id).first()
    ClientProfile.objects.create(
        user=user,
        organization=org,
        public_id=_public_id("CLT", f"client-{org.id}"),
        company_name=company_name,
        assigned_account_manager=am,
        **{k: v for k, v in profile_fields.items() if hasattr(ClientProfile, k)},
    )
    inv = create_invitation(user=user, invited_by=actor, purpose=AccountInvitation.Purpose.CLIENT)
    if not send_invitation_email(inv):
        raise RuntimeError("Invitation email could not be sent.")
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.CLIENT_CREATED, message=email)
    return user


@transaction.atomic
def create_order(
    *,
    actor,
    client_public_id: str,
    service_slug: str,
    package_slug: str,
    requirements: str = "",
    priority: str = "medium",
    quantity: int = 1,
    account_manager_id: str | None = None,
    start_date=None,
    expected_delivery_date=None,
):
    org = get_user_organization(actor)
    if org is None:
        raise ValueError("Organization not found.")
    client = ClientProfile.objects.select_related("user").get(organization=org, public_id=client_public_id)
    service = Service.objects.get(slug=service_slug, status="active")
    package = Package.objects.get(service=service, slug=package_slug, status="active")
    price = package.base_price * quantity
    am = None
    if account_manager_id:
        am = EmployeeProfile.objects.filter(organization=org, public_id=account_manager_id).first()
    order = Order.objects.create(
        public_id=_public_id("ORD", f"order-{org.id}"),
        title=f"{package.name} — {client.company_name}",
        organization=org,
        client=client,
        service=service,
        package=package,
        package_snapshot_name=package.name,
        package_snapshot_price=package.base_price,
        quantity=quantity,
        requirements=requirements,
        priority=priority,
        subtotal=price,
        total=price,
        workflow_stage=OrderWorkflowStage.SUBMITTED,
        assigned_account_manager=am,
        start_date=start_date,
        expected_delivery_date=expected_delivery_date,
        created_by=actor,
    )
    OrderStatusHistory.objects.create(
        order=order,
        from_stage="",
        to_stage=OrderWorkflowStage.SUBMITTED,
        note="Order created",
        actor=actor,
    )
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.ORDER_CREATED, message=order.public_id)

    def _notify():
        from apps.crm.notify_hooks import notify_order_created

        notify_order_created(order=order, actor=actor, organization=org)

    transaction.on_commit(_notify)
    return order


@transaction.atomic
def create_task(
    *,
    actor,
    order_public_id: str,
    title: str,
    description: str,
    employee_public_id: str = "",
    priority: str = "medium",
    expected_delivery_date=None,
    content_type: str = "",
):
    from apps.tasks.models import TaskAssignmentHistory, TaskStatusHistory

    org = get_user_organization(actor)
    order = Order.objects.select_related("client", "service").get(organization=org, public_id=order_public_id)
    employee = None
    if employee_public_id:
        employee = EmployeeProfile.objects.get(organization=org, public_id=employee_public_id)
    task = Task.objects.create(
        public_id=_public_id("TSK", f"task-{org.id}"),
        organization=org,
        order=order,
        client=order.client,
        assigned_employee=employee,
        title=title,
        description=description,
        service=order.service,
        content_type=content_type or "",
        priority=priority,
        expected_delivery_date=expected_delivery_date,
        status=TaskStatus.SUBMITTED,
        created_by=actor,
    )
    TaskStatusHistory.objects.create(task=task, from_status="", to_status=TaskStatus.SUBMITTED, actor=actor)
    if employee:
        TaskAssignmentHistory.objects.create(task=task, to_employee=employee, actor=actor)
    ActivityLog.objects.create(organization=org, actor=actor, event=ActivityEvent.TASK_CREATED, message=task.public_id)

    if employee:

        def _assign():
            from apps.crm.notify_hooks import notify_task_assigned

            notify_task_assigned(task=task, employee=employee, organization=org, reassignment=False)

        transaction.on_commit(_assign)
    return task


def set_user_active(actor, user_id, *, active: bool):
    org = get_user_organization(actor)
    user = User.objects.get(pk=user_id)
    # org check via profiles
    if hasattr(user, "administrator_profile") and user.administrator_profile.organization_id != org.id:
        raise PermissionError("Cross-organization denied.")
    if active:
        user.account_status = AccountStatus.ACTIVE
        user.is_active = True
    else:
        user.account_status = AccountStatus.INACTIVE
        user.is_active = False
        from apps.accounts.password_recovery import clear_user_sessions

        clear_user_sessions(user)
    user.save(update_fields=["account_status", "is_active"])
    return user