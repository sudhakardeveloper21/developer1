"""Public catalog from PostgreSQL."""

from apps.core.models import Package, Service


def service_dict(service: Service) -> dict:
    return {
        "id": str(service.id),
        "slug": service.slug,
        "name": service.name,
        "description": service.description,
        "status": service.status,
    }


def package_dict(package: Package) -> dict:
    return {
        "id": str(package.id),
        "slug": package.slug,
        "service_slug": package.service.slug,
        "name": package.name,
        "description": package.description,
        "base_price": float(package.base_price),
        "status": package.status,
    }


def active_services():
    return [service_dict(s) for s in Service.objects.filter(status="active").order_by("sort_order")]


def active_packages():
    return [package_dict(p) for p in Package.objects.filter(status="active").select_related("service").order_by("sort_order")]