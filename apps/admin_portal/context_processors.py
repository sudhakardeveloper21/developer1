"""Global template choices for CRM modals."""

from apps.accounts.access import get_user_organization
from apps.accounts.models import ClientProfile, EmployeeProfile
from apps.accounts.access import org_filter
from apps.core.models import Package, Service
from apps.orders.models import Order


def crm_form_choices(request):
    if not getattr(request, "user", None) or not request.user.is_authenticated:
        return {}
    from apps.accounts.access import client_visible_orders, get_client_profile
    from apps.accounts.models import UserRole

    org = get_user_organization(request.user)
    if org is None:
        return {}
    if request.user.role == UserRole.CLIENT:
        profile = get_client_profile(request.user)
        if profile is None:
            return {}
        orders = [
            {"id": o.public_id, "label": f"{o.public_id} — {o.title or o.package_snapshot_name}"}
            for o in client_visible_orders(request.user, Order.objects.filter(client=profile)).order_by("-created_at")[:50]
        ]
        return {"crm_orders": orders, "crm_clients": [], "crm_services": [], "crm_packages": [], "crm_employees": []}
    clients = [
        {"id": p.public_id, "label": f"{p.public_id} — {p.company_name}"}
        for p in ClientProfile.objects.filter(organization=org).select_related("user")[:200]
    ]
    services = [{"slug": s.slug, "name": s.name} for s in Service.objects.filter(status="active").order_by("sort_order")]
    packages = [
        {"slug": p.slug, "service_slug": p.service.slug, "name": p.name}
        for p in Package.objects.filter(status="active").select_related("service").order_by("sort_order")[:200]
    ]
    employees = [
        {"id": p.public_id, "name": p.user.display_name}
        for p in EmployeeProfile.objects.filter(organization=org).select_related("user")[:200]
    ]
    orders = [
        {"id": o.public_id, "label": f"{o.public_id} — {o.title or o.package_snapshot_name}"}
        for o in org_filter(Order.objects.select_related("client"), request.user).order_by("-created_at")[:200]
    ]
    return {
        "crm_clients": clients,
        "crm_services": services,
        "crm_packages": packages,
        "crm_employees": employees,
        "crm_orders": orders,
    }