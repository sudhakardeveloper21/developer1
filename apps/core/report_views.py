from django.http import HttpResponse
from django.shortcuts import render

from apps.core.report_data import admin_report, client_report
from apps.core.report_export import csv_bytes, pdf_bytes


CLIENT_KINDS = [
    ("monthly", "Monthly work summary"),
    ("tasks", "Task progress report"),
    ("orders", "Order progress report"),
    ("deliverables", "Completed deliverables report"),
    ("usage", "Subscription usage report"),
    ("payments", "Payment statement"),
    ("outstanding", "Outstanding balance report"),
]
ADMIN_KINDS = [
    ("clients", "Client report"),
    ("subscriptions", "Subscription report"),
    ("orders", "Order report"),
    ("tasks", "Task report"),
    ("revenue", "Revenue report"),
    ("payments", "Payment report"),
    ("outstanding", "Outstanding payments report"),
    ("workload", "Employee workload report"),
]


def _download(report, fmt):
    if fmt == "csv":
        response = HttpResponse(csv_bytes(report), content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="content-club-report.csv"'
        return response
    response = HttpResponse(pdf_bytes(report), content_type="application/pdf")
    response["Content-Disposition"] = 'attachment; filename="content-club-report.pdf"'
    return response


def client_reports(request):
    from apps.client_portal.views import _ctx

    kind = request.GET.get("kind", "monthly")
    report = client_report(request.user, kind, request)
    if request.GET.get("download") in {"csv", "pdf"}:
        return _download(report, request.GET["download"])
    return render(
        request,
        "reports/report_page.html",
        _ctx(request, "Reports", "Your account reports.", "client_portal:reports", {"report": report, "kinds": CLIENT_KINDS, "kind": kind, "report_layout": "layouts/base_client_portal.html"}),
    )


def admin_reports(request):
    from apps.admin_portal.views import _admin_ctx

    kind = request.GET.get("kind", "clients")
    report = admin_report(request.user, kind, request)
    if request.GET.get("download") in {"csv", "pdf"}:
        return _download(report, request.GET["download"])
    return render(
        request,
        "reports/report_page.html",
        _admin_ctx(request, "Reports", "Organization reports from live records.", url_name="admin_portal:reports", extra={"report": report, "kinds": ADMIN_KINDS, "kind": kind, "report_layout": "layouts/base_dashboard.html"}),
    )
