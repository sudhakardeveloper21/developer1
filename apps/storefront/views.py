from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.views.decorators.http import require_http_methods

from apps.accounts.routing import dashboard_reverse_for_user
from apps.core.models import Service
from apps.storefront import catalog
from apps.storefront import lp_context
from apps.storefront import public_enquiry

_LANDING_REDIRECT = "storefront:home"


def classic_home(request):
    """Previous V1 public storefront (demo CRM marketing layout)."""
    return render(
        request,
        "storefront/home.html",
        {"services": catalog.active_services(), "packages": catalog.active_packages()},
    )


def home(request):
    """Site root: advertising landing page; signed-in users go to their workspace dashboard."""
    if request.user.is_authenticated:
        return redirect(dashboard_reverse_for_user(request.user))
    return content_club_landing(request)


def services(request):
    return render(request, "storefront/services.html", {"services": catalog.active_services()})


def service_detail(request):
    services = catalog.active_services()
    service = services[0] if services else {"name": "Services", "description": "", "slug": ""}
    return render(request, "storefront/service_detail.html", {"service": service})


def packages(request):
    return render(request, "storefront/packages.html", {"packages": catalog.active_packages()})


def service_detail_by_slug(request, slug):
    service_obj = get_object_or_404(Service, slug=slug, status="active")
    service = catalog.service_dict(service_obj)
    return render(request, "storefront/service_detail.html", {"service": service})


@require_http_methods(["GET", "POST"])
def content_club_landing(request):
    if request.user.is_authenticated and request.method == "GET":
        return redirect(dashboard_reverse_for_user(request.user))

    ctx = lp_context.build_lp_context()
    ctx["enquiry_success"] = None
    ctx["order_open"] = False
    ctx["form"] = {
        "name": "",
        "email": "",
        "phone": "",
        "company": "",
        "message": "",
        "package_key": request.GET.get("package", ""),
    }

    if request.method == "POST":
        if request.POST.get("website"):
            messages.error(request, "Unable to submit enquiry.")
            return redirect(reverse(_LANDING_REDIRECT) + "#packages")

        if not public_enquiry.check_rate_limit(request):
            messages.error(request, "Too many enquiries from this connection. Please try again later.")
            return redirect(reverse(_LANDING_REDIRECT) + "#packages")

        if request.POST.get("consent") != "on":
            messages.error(request, "Please confirm you agree to be contacted about this enquiry.")
            ctx["order_open"] = True
            ctx["form"] = {
                "name": request.POST.get("name", ""),
                "email": request.POST.get("email", ""),
                "phone": request.POST.get("phone", ""),
                "company": request.POST.get("company", ""),
                "message": request.POST.get("message", ""),
                "package_key": request.POST.get("package_key", ""),
            }
            return render(request, "storefront/lp_content_club.html", ctx)

        package_key = request.POST.get("package_key", "")
        parts = package_key.split("|", 3)
        if len(parts) != 4:
            messages.error(request, "Please select a package.")
            ctx["order_open"] = True
            return render(request, "storefront/lp_content_club.html", ctx)

        category, code, name, price_label = parts
        try:
            from apps.storefront.subscription_apply import send_confirmation, submit_application

            application = submit_application(
                data={
                    "name": request.POST.get("name", ""),
                    "email": request.POST.get("email", ""),
                    "phone": request.POST.get("phone", ""),
                    "company": request.POST.get("company", ""),
                    "industry": request.POST.get("industry", ""),
                    "website": request.POST.get("website", ""),
                    "package_code": code,
                    "message": request.POST.get("message", ""),
                }
            )
            send_confirmation(application)
            lead = application.lead
        except ValueError as exc:
            messages.error(request, str(exc))
            ctx["order_open"] = True
            ctx["form"] = {
                "name": request.POST.get("name", ""),
                "email": request.POST.get("email", ""),
                "phone": request.POST.get("phone", ""),
                "company": request.POST.get("company", ""),
                "message": request.POST.get("message", ""),
                "package_key": package_key,
            }
            return render(request, "storefront/lp_content_club.html", ctx)

        return redirect(
            reverse("storefront:lp_enquiry_success", kwargs={"lead_id": lead.public_id})
        )

    pre = request.GET.get("package", "")
    if pre:
        for choice in ctx["enquiry_packages"]:
            if choice["code"] == pre:
                ctx["form"]["package_key"] = "|".join(
                    [choice["category"], choice["code"], choice["name"], choice["price_label"]]
                )
                break

    return render(request, "storefront/lp_content_club.html", ctx)


def content_club_enquiry_success(request, lead_id: str):
    return render(
        request,
        "storefront/lp_enquiry_success.html",
        {"lead_id": lead_id},
    )