"""POST handlers for admin CRM forms."""

import logging

from django.contrib import messages
from django.shortcuts import redirect
from django.urls import reverse
from django.views.decorators.http import require_POST

from apps.accounts.permissions import Perm, require_permission
from apps.core.files.service import save_attachment
from apps.core.models import Attachment
from apps.crm import lifecycle
from apps.crm import services as crm

logger = logging.getLogger(__name__)


def _redirect_back(request, default_name: str):
    nxt = request.POST.get("next") or request.META.get("HTTP_REFERER")
    if nxt:
        return redirect(nxt)
    return redirect(reverse(default_name))


@require_POST
@require_permission(Perm.ADMIN_MANAGE)
def create_administrator(request):
    try:
        crm.create_administrator(
            actor=request.user,
            full_name=request.POST.get("full_name", ""),
            email=request.POST.get("email", ""),
            phone=request.POST.get("phone", ""),
            department=request.POST.get("department", ""),
            admin_role=request.POST.get("administrator_role", ""),
        )
        messages.success(request, "Administrator invited successfully.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:administrators")


@require_POST
@require_permission(Perm.EMPLOYEE_MANAGE)
def create_employee(request):
    try:
        crm.create_employee(
            actor=request.user,
            first_name=request.POST.get("first_name", ""),
            last_name=request.POST.get("last_name", ""),
            email=request.POST.get("email", ""),
            phone=request.POST.get("phone", ""),
            role=request.POST.get("role", ""),
            department=request.POST.get("department", ""),
            designation=request.POST.get("designation", ""),
        )
        messages.success(request, "Employee invited successfully.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:employees")


@require_POST
@require_permission(Perm.CLIENT_MANAGE)
def create_client(request):
    try:
        crm.create_client(
            actor=request.user,
            first_name=request.POST.get("first_name", ""),
            last_name=request.POST.get("last_name", ""),
            email=request.POST.get("email", ""),
            phone=request.POST.get("phone", ""),
            company_name=request.POST.get("company_name", ""),
            account_manager_id=request.POST.get("account_manager") or None,
        )
        messages.success(request, "Client invited successfully.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:clients")


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def create_order(request):
    try:
        crm.create_order(
            actor=request.user,
            client_public_id=request.POST.get("client_id", ""),
            service_slug=request.POST.get("service_slug", ""),
            package_slug=request.POST.get("package_slug", ""),
            requirements=request.POST.get("requirements", ""),
            priority=request.POST.get("priority", "medium"),
            quantity=int(request.POST.get("quantity") or 1),
            account_manager_id=request.POST.get("account_manager") or None,
        )
        messages.success(request, "Order created successfully.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:orders")


@require_POST
@require_permission(Perm.TASK_MANAGE)
def create_task(request):
    try:
        due = request.POST.get("expected_delivery_date") or None
        crm.create_task(
            actor=request.user,
            order_public_id=request.POST.get("order_id", ""),
            title=request.POST.get("title", ""),
            description=request.POST.get("description", ""),
            employee_public_id=request.POST.get("employee_id", ""),
            priority=request.POST.get("priority", "medium"),
            expected_delivery_date=due,
            content_type=request.POST.get("content_type", ""),
        )
        messages.success(request, "Task created successfully.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:tasks")


@require_POST
@require_permission(Perm.TASK_MANAGE)
def upload_task_attachment(request, task_id):
    from apps.accounts.access import org_filter, user_can_access_task
    from apps.tasks.models import Task

    task = org_filter(Task.objects.select_related("order"), request.user).filter(public_id=task_id).first()
    if task is None or not user_can_access_task(request.user, task):
        from django.http import Http404

        raise Http404()
    uploaded = request.FILES.get("file")
    if not uploaded:
        messages.error(request, "No file selected.")
        return redirect(reverse("admin_portal:task_detail", args=[task_id]))
    try:
        purpose = request.POST.get("purpose") or Attachment.Purpose.TASK
        client_visible = request.POST.get("client_visible") == "1"
        from apps.accounts.access import get_user_organization
        from apps.core.files.post_upload import after_attachment_saved

        attachment = save_attachment(
            user=request.user,
            file_obj=uploaded,
            task=task,
            order=task.order,
            purpose=purpose,
            client_visible=client_visible,
        )
        after_attachment_saved(user=request.user, attachment=attachment, organization=get_user_organization(request.user))
        messages.success(request, "File uploaded successfully.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:task_detail", args=[task_id]))


@require_POST
def upload_order_attachment(request, order_id):
    from apps.accounts.access import get_user_organization, org_filter, user_can_access_order
    from apps.core.files.post_upload import after_attachment_saved
    from apps.orders.models import Order

    if not request.user.is_authenticated:
        return redirect("accounts:login")
    order = org_filter(Order.objects.select_related("client"), request.user).filter(public_id=order_id).first()
    if order is None or not user_can_access_order(request.user, order):
        from django.http import Http404

        raise Http404()
    uploaded = request.FILES.get("file")
    if not uploaded:
        messages.error(request, "No file selected.")
        return redirect(reverse("admin_portal:order_detail", args=[order_id]))
    try:
        purpose = request.POST.get("purpose") or Attachment.Purpose.ORDER
        client_visible = request.POST.get("client_visible") == "1"
        attachment = save_attachment(
            user=request.user,
            file_obj=uploaded,
            order=order,
            purpose=purpose,
            client_visible=client_visible,
        )
        after_attachment_saved(
            user=request.user,
            attachment=attachment,
            organization=get_user_organization(request.user),
        )
        messages.success(request, "File uploaded successfully.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:order_detail", args=[order_id]))


@require_POST
@require_permission(Perm.EMPLOYEE_MANAGE)
def set_user_active(request, user_id):
    active = request.POST.get("active") == "1"
    try:
        lifecycle.set_account_active(actor=request.user, user_id=user_id, active=active)
        messages.success(request, "Account status updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:employees")


@require_POST
@require_permission(Perm.EMPLOYEE_MANAGE)
def resend_invitation(request, user_id):
    try:
        lifecycle.resend_invitation(actor=request.user, user_id=user_id)
        messages.success(request, "Invitation resent.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:employees")


@require_POST
@require_permission(Perm.CLIENT_MANAGE)
def update_client(request, client_id):
    try:
        lifecycle.update_client_profile(
            actor=request.user,
            client_public_id=client_id,
            first_name=request.POST.get("first_name"),
            last_name=request.POST.get("last_name"),
            phone=request.POST.get("phone"),
            company_name=request.POST.get("company_name"),
            city=request.POST.get("city"),
            account_manager_id=request.POST.get("account_manager"),
        )
        messages.success(request, "Client updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:client_detail", args=[client_id]))


@require_POST
@require_permission(Perm.EMPLOYEE_MANAGE)
def update_employee(request, employee_id):
    try:
        lifecycle.update_employee_profile(
            actor=request.user,
            employee_public_id=employee_id,
            first_name=request.POST.get("first_name"),
            last_name=request.POST.get("last_name"),
            phone=request.POST.get("phone"),
            role=request.POST.get("role"),
            department=request.POST.get("department"),
            designation=request.POST.get("designation"),
        )
        messages.success(request, "Employee updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:employee_detail", args=[employee_id]))


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def update_order(request, order_id):
    try:
        lifecycle.update_order_fields(
            actor=request.user,
            order_public_id=order_id,
            priority=request.POST.get("priority"),
            requirements=request.POST.get("requirements"),
            account_manager_id=request.POST.get("account_manager"),
        )
        messages.success(request, "Order updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:order_detail", args=[order_id]))


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def order_transition(request, order_id):
    try:
        lifecycle.advance_order(
            actor=request.user,
            order_public_id=order_id,
            to_stage=request.POST.get("to_stage", ""),
            note=request.POST.get("note", ""),
        )
        messages.success(request, "Order stage updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:order_detail", args=[order_id]))


@require_POST
@require_permission(Perm.TASK_MANAGE)
def update_task(request, task_id):
    try:
        lifecycle.update_task_fields(
            actor=request.user,
            task_public_id=task_id,
            title=request.POST.get("title"),
            description=request.POST.get("description"),
            internal_notes=request.POST.get("internal_notes"),
            priority=request.POST.get("priority"),
            employee_public_id=request.POST.get("employee_id"),
            status=request.POST.get("status"),
        )
        messages.success(request, "Task updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:task_detail", args=[task_id]))


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def create_lead(request):
    try:
        lifecycle.create_lead(
            actor=request.user,
            name=request.POST.get("name", ""),
            email=request.POST.get("email", ""),
            phone=request.POST.get("phone", ""),
            company=request.POST.get("company", ""),
            source=request.POST.get("source", ""),
        )
        messages.success(request, "Lead created.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:leads")


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def update_lead(request, lead_id):
    try:
        lifecycle.update_lead(
            actor=request.user,
            lead_public_id=lead_id,
            name=request.POST.get("name"),
            status=request.POST.get("status"),
            notes=request.POST.get("notes"),
        )
        messages.success(request, "Lead updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:lead_detail", args=[lead_id]))


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def create_payment(request):
    try:
        lifecycle.create_payment_record(
            actor=request.user,
            order_public_id=request.POST.get("order_id", ""),
            amount=request.POST.get("amount", "0"),
            method=request.POST.get("method", ""),
            notes=request.POST.get("notes", ""),
        )
        messages.success(request, "Payment record created (pending).")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:payments")


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def record_payment(request, payment_id):
    try:
        lifecycle.record_payment_manually(
            actor=request.user,
            payment_public_id=payment_id,
            reference=request.POST.get("reference", ""),
        )
        messages.success(request, "Payment marked as recorded.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:payment_detail", args=[payment_id]))


@require_POST
@require_permission(Perm.CLIENT_MANAGE)
def create_contract(request):
    try:
        lifecycle.create_contract(
            actor=request.user,
            client_public_id=request.POST.get("client_id", ""),
            title=request.POST.get("title", ""),
            value=request.POST.get("value") or 0,
            notes=request.POST.get("notes", ""),
        )
        messages.success(request, "Contract created.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:contracts")


@require_POST
def mark_notification_read(request, notification_id):
    if not request.user.is_authenticated:
        return redirect("accounts:login")
    try:
        lifecycle.mark_notification_read(user=request.user, notification_id=notification_id)
        messages.success(request, "Marked as read.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:notification_detail", args=[notification_id]))


@require_POST
def delete_attachment(request, attachment_id):
    if not request.user.is_authenticated:
        return redirect("accounts:login")
    try:
        lifecycle.soft_delete_attachment(actor=request.user, attachment_id=attachment_id)
        messages.success(request, "File removed.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:dashboard")


@require_POST
def upload_profile_image(request):
    if not request.user.is_authenticated:
        return redirect("accounts:login")
    uploaded = request.FILES.get("profile_image")
    if not uploaded:
        messages.error(request, "No file selected.")
        return _redirect_back(request, "admin_portal:profile")
    try:
        target = request.user
        target.profile_image.save(uploaded.name, uploaded, save=True)
        messages.success(request, "Profile image updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return _redirect_back(request, "admin_portal:profile")


@require_POST
@require_permission(Perm.ADMIN_MANAGE)
def update_administrator(request, admin_id):
    try:
        lifecycle.update_administrator_profile(
            actor=request.user,
            admin_user_id=admin_id,
            first_name=request.POST.get("first_name"),
            last_name=request.POST.get("last_name"),
            phone=request.POST.get("phone"),
            department=request.POST.get("department"),
        )
        messages.success(request, "Administrator updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:administrator_detail", args=[admin_id]))


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def update_service(request, service_id):
    try:
        lifecycle.update_service(
            actor=request.user,
            service_slug=service_id,
            name=request.POST.get("name"),
            description=request.POST.get("description"),
            status=request.POST.get("status"),
        )
        messages.success(request, "Service updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:service_detail", args=[service_id]))


@require_POST
@require_permission(Perm.ORDER_MANAGE)
def update_package(request, package_id):
    try:
        lifecycle.update_package(
            actor=request.user,
            package_slug=package_id,
            name=request.POST.get("name"),
            description=request.POST.get("description"),
            status=request.POST.get("status"),
            base_price=request.POST.get("base_price"),
        )
        messages.success(request, "Package updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:package_detail", args=[package_id]))


@require_POST
@require_permission(Perm.CLIENT_MANAGE)
def update_contract(request, contract_id):
    try:
        lifecycle.update_contract(
            actor=request.user,
            contract_public_id=contract_id,
            title=request.POST.get("title"),
            notes=request.POST.get("notes"),
            status=request.POST.get("status"),
            value=request.POST.get("value"),
        )
        messages.success(request, "Contract updated.")
    except Exception as exc:
        logger.exception('CRM action failed')
        messages.error(request, str(exc))
    return redirect(reverse("admin_portal:contract_detail", args=[contract_id]))


@require_POST
def mark_all_notifications_read(request):
    if not request.user.is_authenticated:
        return redirect("accounts:login")
    lifecycle.mark_all_notifications_read(user=request.user)
    messages.success(request, "All notifications marked as read.")
    return _redirect_back(request, "admin_portal:notifications")

@require_POST
@require_permission(Perm.EMPLOYEE_MANAGE)
def delete_employee(request, employee_id):
    import logging
    from django.db import transaction, router
    from django.contrib.admin.utils import NestedObjects
    from django.core.exceptions import PermissionDenied
    from apps.accounts.models import EmployeeProfile, UserRole
    from apps.accounts.access import get_user_organization

    org = get_user_organization(request.user)
    if request.user.role != UserRole.SUPER_ADMIN or org is None:
        raise PermissionDenied()
    try:
        with transaction.atomic():
            employee = EmployeeProfile.objects.select_for_update().get(
                organization=org, public_id=employee_id)
            user = type(employee.user).objects.select_for_update().get(pk=employee.user_id)
            if user.pk == request.user.pk or user.is_superuser or user.role == UserRole.SUPER_ADMIN:
                raise PermissionDenied()
            if user.is_active or user.account_status != "pending":
                messages.error(request, "Only pending employees can be deleted. Deactivate other accounts instead.")
                return redirect("admin_portal:employees")
            collector = NestedObjects(using=router.db_for_write(type(user)))
            collector.collect([user])
            allowed = {"accounts.user", "accounts.employeeprofile", "accounts.accountinvitation", "accounts.otpchallenge", "accounts.passwordresetgrant"}
            if collector.protected or any(bool(q) for groups in collector.field_updates.values() for q in groups) or any(objects and model._meta.label_lower not in allowed for model, objects in collector.data.items()):
                messages.error(request, "Employee has related records. Deactivate instead.")
                return redirect("admin_portal:employees")
            user.delete()
        messages.success(request, "Employee deleted successfully.")
    except PermissionDenied:
        raise
    except EmployeeProfile.DoesNotExist:
        messages.error(request, "Employee not found.")
    except Exception:
        logging.getLogger(__name__).exception("Employee deletion failed")
        messages.error(request, "Unable to delete employee.")
    return redirect("admin_portal:employees")
