from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from apps.core import views as core_views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", include("apps.storefront.urls")),
    path("", include("apps.orders.urls")),
    path("", include("apps.accounts.urls")),
    path("admin-portal/", include("apps.admin_portal.urls")),
    path("employee/", include("apps.employee_portal.urls")),
    path("client/", include("apps.client_portal.urls")),
    path("", include("apps.core.urls_files")),
]

handler403 = core_views.error_403
handler404 = core_views.error_404
handler500 = core_views.error_500

if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATICFILES_DIRS[0])
# Private uploads are not served from MEDIA_URL — use attachment_download only.