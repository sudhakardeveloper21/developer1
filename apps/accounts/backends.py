"""Email-based authentication backend (case-insensitive lookup)."""

from django.contrib.auth.backends import ModelBackend

from apps.accounts.models import AccountStatus, User


class EmailAuthBackend(ModelBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        email = kwargs.get("email") or username
        if not email or password is None:
            return None

        email = User.objects.normalize_email(email).strip().lower()
        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return None

        if not user.is_active or user.account_status != AccountStatus.ACTIVE:
            return None

        if user.check_password(password):
            return user
        return None

    def get_user(self, user_id):
        try:
            return User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return None