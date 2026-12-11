"""Verify authenticate() for a transient Super Admin (transaction rolled back)."""

import os
import sys
from pathlib import Path

import django

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.contrib.auth import authenticate
from django.db import transaction

from apps.accounts.models import AdministratorProfile, User, UserRole
from apps.core.models import Organization


def main() -> int:
    email = "v2-auth-backend@example.invalid"
    User.objects.filter(email=email).delete()

    with transaction.atomic():
        org = Organization.objects.create(name="__v2_auth_org__", status="active")
        user = User.objects.create_superuser(
            email=email,
            password="Auth-Backend-Test-9!",
            first_name="Auth",
            last_name="Verify",
            role=UserRole.SUPER_ADMIN,
        )
        AdministratorProfile.objects.create(
            user=user,
            organization=org,
            department="Administration",
            administrator_role="Super Admin",
        )
        ok = authenticate(username=email, password="Auth-Backend-Test-9!")
        bad = authenticate(username=email, password="wrong-password")
        if not ok or ok.pk != user.pk:
            print("AUTH_BACKEND=FAILED valid_login")
            return 1
        if bad is not None:
            print("AUTH_BACKEND=FAILED invalid_login_accepted")
            return 1
        if not user.check_password("Auth-Backend-Test-9!"):
            print("AUTH_BACKEND=FAILED password_hash")
            return 1
        transaction.set_rollback(True)

    if User.objects.filter(email=email).exists():
        User.objects.filter(email=email).delete()
        Organization.objects.filter(name="__v2_auth_org__").delete()

    print("AUTH_BACKEND=OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())