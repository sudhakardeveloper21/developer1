from django.shortcuts import render

from apps.storefront import catalog


def order_start(request):
    packages = catalog.active_packages()
    services = catalog.active_services()
    return render(request, "orders/start.html", {"services": services, "packages": packages, "step": 1})


def order_review(request):
    packages = catalog.active_packages()
    services = catalog.active_services()
    package = packages[0] if packages else {}
    service = services[0] if services else {}
    return render(request, "orders/review.html", {"package": package, "service": service, "step": 5})


def order_confirmation(request):
    return render(request, "orders/confirmation.html", {"order_id": "ORD-PENDING", "step": 6})