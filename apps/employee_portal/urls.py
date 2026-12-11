from django.urls import path

from . import crm_actions, views

app_name = "employee_portal"

urlpatterns = [
    path("actions/tasks/<str:task_id>/attachments/", crm_actions.upload_task_attachment, name="upload_task_attachment"),
    path("actions/notifications/mark-all-read/", crm_actions.mark_all_notifications_read, name="action_mark_all_notifications_read"),
    path("dashboard/", views.dashboard, name="dashboard"),
    path("tasks/", views.tasks, name="tasks"),
    path("tasks/<str:task_id>/", views.task_detail, name="task_detail"),
    path("orders/", views.orders, name="orders"),
    path("production/", views.production, name="production"),
    path("calendar/", views.calendar, name="calendar"),
    path("deliverables/", views.deliverables, name="deliverables"),
    path("revisions/", views.revisions, name="revisions"),
    path("notifications/", views.notifications, name="notifications"),
    path("profile/", views.profile, name="profile"),
    path("settings/", views.settings_page, name="settings"),
]