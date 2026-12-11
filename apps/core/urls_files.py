from django.urls import path

from apps.core import file_views

urlpatterns = [
    path("files/<uuid:attachment_id>/download/", file_views.download_attachment, name="attachment_download"),
    path("profile-image/<uuid:user_id>/", file_views.profile_image, name="profile_image"),
]