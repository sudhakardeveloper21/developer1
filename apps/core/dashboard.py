from django.urls import resolve, Resolver404


def build_dashboard_context(
    *,
    request,
    workspace: str,
    workspace_label: str,
    nav_sections,
    page_title: str,
    page_description: str = "",
    breadcrumbs=None,
    active_url_name: str | None = None,
    extra=None,
):
    if active_url_name is None:
        try:
            active_url_name = resolve(request.path).view_name
        except Resolver404:
            active_url_name = ""

    ctx = {
        "workspace": workspace,
        "workspace_label": workspace_label,
        "nav_sections": nav_sections,
        "page_title": page_title,
        "page_description": page_description,
        "breadcrumbs": breadcrumbs or [],
        "active_url_name": active_url_name,
    }
    if extra:
        ctx.update(extra)
    return ctx