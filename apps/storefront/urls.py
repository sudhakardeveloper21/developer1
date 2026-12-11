from django.urls import path

from . import views

app_name = "storefront"

urlpatterns = [
    path("", views.home, name="home"),
    path("classic/", views.classic_home, name="classic_home"),
    path("lp/content-club/", views.home, name="lp_content_club"),
    path(
        "lp/content-club/enquiry/<str:lead_id>/",
        views.content_club_enquiry_success,
        name="lp_enquiry_success",
    ),
    path("services/", views.services, name="services"),
    path("services/detail/", views.service_detail, name="service_detail"),
    path("services/<slug:slug>/", views.service_detail_by_slug, name="service_detail_slug"),
    path("packages/", views.packages, name="packages"),
]