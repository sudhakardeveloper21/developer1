from django.urls import path

from . import profile_views, views

app_name = "accounts"

urlpatterns = [
    path("activate/<str:token>/", views.activate_account, name="activate_account"),
    path("login/", views.login, name="login"),
    path("login/otp/", views.login_otp, name="login_otp"),
    path("login/verify/", views.login_verify, name="login_verify"),
    path("login/verify/resend/", views.login_otp_resend, name="login_otp_resend"),
    path("forgot-password/", views.forgot_password, name="forgot_password"),
    path("forgot-password/verify/", views.forgot_password_verify, name="forgot_password_verify"),
    path("forgot-password/verify/resend/", views.forgot_password_resend, name="forgot_password_resend"),
    path("reset-password/", views.reset_password, name="reset_password"),
    path("register/", views.register, name="register"),
    path("access-denied/", views.access_denied, name="access_denied"),
    path("logout/", views.logout, name="logout"),
    path("profile/update/", profile_views.update_profile, name="profile_update"),
    path("profile/image/", profile_views.upload_profile_image, name="profile_image_upload"),
    path("profile/image/remove/", profile_views.remove_profile_image, name="profile_image_remove"),
    path("profile/change-password/", profile_views.change_password, name="change_password"),
    path("auth/redirect/", views.post_login_redirect, name="post_login_redirect"),
    path("demo-workspace/", views.demo_workspace, name="demo_workspace"),
    path("demo/<str:workspace>/", views.demo_workspace_get, name="demo_workspace_get"),
]