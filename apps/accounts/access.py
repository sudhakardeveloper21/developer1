"""Organization membership and queryset scoping for CRM authorization."""

from __future__ import annotations

from django.db import models
from django.db.models import QuerySet

from apps.accounts.models import (
    AccountStatus,
    AdministratorProfile,
    ClientProfile,
    EmployeeProfile,
    User,
    UserRole,
)


def get_user_organization(user) -> "Organization | None":
    if not user.is_authenticated:
        return None
    if hasattr(user, "administrator_profile"):
        try:
            return user.administrator_profile.organization
        except AdministratorProfile.DoesNotExist:
            pass
    if hasattr(user, "employee_profile"):
        try:
            return user.employee_profile.organization
        except EmployeeProfile.DoesNotExist:
            pass
    if hasattr(user, "client_profile"):
        try:
            return user.client_profile.organization
        except ClientProfile.DoesNotExist:
            pass
    return None


def user_is_active_member(user) -> bool:
    return bool(
        user.is_authenticated
        and user.is_active
        and user.account_status == AccountStatus.ACTIVE
    )


def get_client_profile(user) -> ClientProfile | None:
    if not user.is_authenticated or user.role != UserRole.CLIENT:
        return None
    try:
        return user.client_profile
    except ClientProfile.DoesNotExist:
        return None


def get_employee_profile(user) -> EmployeeProfile | None:
    if not user.is_authenticated or user.role not in {
        UserRole.STUDIO_MANAGER,
        UserRole.SALES_EXECUTIVE,
        UserRole.ACCOUNT_MANAGER,
        UserRole.PRODUCER,
        UserRole.QUALITY_ANALYST,
    }:
        return None
    try:
        return user.employee_profile
    except EmployeeProfile.DoesNotExist:
        return None


def org_filter(qs: QuerySet, user, org_field: str = "organization") -> QuerySet:
    org = get_user_organization(user)
    if org is None:
        return qs.none()
    return qs.filter(**{org_field: org})


def client_visible_orders(user, qs: QuerySet) -> QuerySet:
    profile = get_client_profile(user)
    if profile is None:
        return qs.none()
    return qs.filter(client=profile)


def employee_visible_orders(user, qs: QuerySet) -> QuerySet:
    emp = get_employee_profile(user)
    if emp is None:
        return qs.none()
    org = get_user_organization(user)
    if user.role in {UserRole.PRODUCER, UserRole.QUALITY_ANALYST}:
        return qs.filter(organization=org, tasks__assigned_employee=emp).distinct()
    if user.role == UserRole.ACCOUNT_MANAGER:
        return qs.filter(organization=org).filter(
            models.Q(assigned_account_manager=emp) | models.Q(client__assigned_account_manager=emp)
        )
    return org_filter(qs, user)


def employee_visible_tasks(user, qs: QuerySet) -> QuerySet:
    emp = get_employee_profile(user)
    if emp is None:
        return qs.none()
    if user.role in {UserRole.PRODUCER, UserRole.QUALITY_ANALYST}:
        return qs.filter(assigned_employee=emp)
    return org_filter(qs, user)


def user_can_access_order(user, order) -> bool:
    org = get_user_organization(user)
    if org is None or order.organization_id != org.id:
        return False
    if user.role == UserRole.SUPER_ADMIN or user.is_superuser:
        return True
    if user.role == UserRole.STUDIO_MANAGER:
        return True
    if user.role == UserRole.CLIENT:
        cp = get_client_profile(user)
        return cp is not None and order.client_id == cp.id
    emp = get_employee_profile(user)
    if emp is None:
        return False
    if user.role == UserRole.ACCOUNT_MANAGER:
        return order.assigned_account_manager_id == emp.id or order.client.assigned_account_manager_id == emp.id
    if user.role in {UserRole.SALES_EXECUTIVE}:
        return True
    if user.role in {UserRole.PRODUCER, UserRole.QUALITY_ANALYST}:
        return order.tasks.filter(assigned_employee=emp).exists()
    return False


def user_can_access_task(user, task) -> bool:
    org = get_user_organization(user)
    if org is None or task.organization_id != org.id:
        return False
    if user.role in {UserRole.SUPER_ADMIN, UserRole.STUDIO_MANAGER} or user.is_superuser:
        return True
    if user.role == UserRole.CLIENT:
        cp = get_client_profile(user)
        return cp is not None and task.client_id == cp.id
    emp = get_employee_profile(user)
    if emp is None:
        return False
    if user.role in {UserRole.ACCOUNT_MANAGER, UserRole.SALES_EXECUTIVE}:
        return True
    return task.assigned_employee_id == emp.id

