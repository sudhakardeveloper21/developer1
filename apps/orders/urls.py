from django.urls import path

from . import views

app_name = "orders"

urlpatterns = [
    path("order/", views.order_start, name="order_start"),
    path("order/review/", views.order_review, name="order_review"),
    path("order/confirmation/", views.order_confirmation, name="order_confirmation"),
]