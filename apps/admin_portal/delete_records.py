from django.contrib import messages
from django.contrib.admin.utils import NestedObjects
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction, IntegrityError, router
from django.shortcuts import redirect
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_protect
from apps.accounts.access import get_user_organization
from apps.accounts.models import AdministratorProfile, ClientProfile, EmployeeProfile, UserRole
from apps.core.models import ActivityLog
import logging

logger = logging.getLogger(__name__)
MODULES = {
    "administrators": (AdministratorProfile, "user_id"),
    "clients": (ClientProfile, "public_id"),
    "employees": (EmployeeProfile, "public_id"),
}

def deletion_rows(request, url_name, rows):
    from django.urls import reverse
    module = url_name.split(":")[-1]
    if module == "employees" or module not in MODULES or not request.user.is_authenticated or request.user.role != UserRole.SUPER_ADMIN:
        return rows
    org = get_user_organization(request.user)
    if org is None:
        return rows
    result = []
    for original in rows:
        row = dict(original)
        identifier = row.get("id")
        if module == "administrators" and str(identifier) == str(request.user.pk):
            identifier = None
        if identifier:
            row["crm_delete_url"] = reverse("admin_portal:action_delete_record", args=[module, identifier])
            row["crm_delete_label"] = "Delete"
        result.append(row)
    return result

@require_POST
@csrf_protect
def delete_record(request, module, record_id):
    if not request.user.is_authenticated or not request.user.is_active or request.user.role != UserRole.SUPER_ADMIN:
        raise PermissionDenied
    org = get_user_organization(request.user)
    if org is None or module not in MODULES:
        raise PermissionDenied
    model, key = MODULES[module]
    try:
        with transaction.atomic():
            qs = model.objects.select_for_update()
            qs = qs.filter(organization=org)
            obj = qs.get(**{key: record_id})
            target = obj
            allowed = {model._meta.label_lower}
            if module in MODULES:
                target = type(obj.user).objects.select_for_update().get(pk=obj.user_id)
                if target.pk == request.user.pk or target.is_superuser or target.role == UserRole.SUPER_ADMIN:
                    raise PermissionDenied
                if target.profile_image:
                    raise ValidationError("Account has a profile file. Deactivate instead.")
                allowed.update({"accounts.user", "accounts.accountinvitation", "accounts.otpchallenge", "accounts.passwordresetgrant"})
            collector = NestedObjects(using=router.db_for_write(type(target)))
            collector.collect([target])
            if collector.protected or any(bool(group) for (field, value), groups in collector.field_updates.items() if not (field.model is ActivityLog and field.name == "actor" and value is None) for group in groups) or any(objects and m._meta.label_lower not in allowed for m, objects in collector.data.items()):
                raise ValidationError("Account has related business records or history. Deactivate instead.")
            # Preserve audit rows and the former actor identifier before SET_NULL.
            for log in ActivityLog.objects.select_for_update().filter(actor=target):
                metadata = dict(log.metadata or {})
                metadata["deleted_actor_id"] = str(target.pk)
                log.metadata = metadata
                log.save(update_fields=["metadata"])
            target.delete()
            event = "Account deleted"
            ActivityLog.objects.create(organization=org, actor=request.user, event="user_status_changed", message=f"{event}: {module}", metadata={"module": module, "record_id": str(record_id)})
        messages.success(request, event + " successfully.")
    except PermissionDenied:
        raise
    except model.DoesNotExist:
        messages.error(request, "Record not found in your permitted workspace.")
    except ValidationError as exc:
        messages.error(request, " ".join(exc.messages))
    except IntegrityError:
        messages.error(request, "Record is linked to other data and cannot be removed.")
    except Exception:
        logger.exception("CRM record deletion failed")
        messages.error(request, "Deletion failed. Check the server log.")
    return redirect("admin_portal:" + module)
