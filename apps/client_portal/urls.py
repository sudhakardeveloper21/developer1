from django.urls import path

from . import crm_actions, views

app_name = "client_portal"

urlpatterns = [
    path("dashboard/", views.dashboard, name="dashboard"),
    path("packages/", views.packages, name="packages"),
    path("orders/", views.orders, name="orders"),
    path("orders/<str:order_id>/", views.order_detail, name="order_detail"),
    path("actions/tasks/create/", crm_actions.create_task, name="action_create_task"),
    path("actions/orders/<str:order_id>/requirements/", crm_actions.upload_order_requirement, name="upload_order_requirement"),
    path("actions/tasks/<str:task_id>/approve/", crm_actions.client_task_approve, name="action_client_task_approve"),
    path("actions/tasks/<str:task_id>/revision/", crm_actions.client_task_revision, name="action_client_task_revision"),
    path("actions/notifications/mark-all-read/", crm_actions.mark_all_notifications_read, name="action_mark_all_notifications_read"),
    path("tasks/", views.tasks, name="tasks"),
    path("tasks/<str:task_id>/", views.task_detail, name="task_detail"),
    path("deliverables/", views.deliverables, name="deliverables"),
    path("approvals/", views.approvals, name="approvals"),
    path("payments/", views.payments, name="payments"),
    path("contracts/", views.contracts, name="contracts"),
    path("notifications/", views.notifications, name="notifications"),
    path("profile/", views.profile, name="profile"),
    path("settings/", views.settings_page, name="settings"),
    path("support/", views.support, name="support"),
]