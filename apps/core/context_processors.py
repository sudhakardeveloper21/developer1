from django.conf import settings

from apps.accounts.routing import workspace_for_role


def site_context(request):
    workspace = "public"
    if request.user.is_authenticated:
        workspace = workspace_for_role(getattr(request.user, "role", "")) or "public"
    elif settings.V1_DEMO_MODE:
        workspace = request.session.get("demo_workspace", "public")
    return {
        "PRODUCT_NAME": "Content Club",
        "BRAND_PARENT": "Urban Nexus",
        "V1_DEMO_MODE": settings.V1_DEMO_MODE,
        "current_workspace": workspace,
    }