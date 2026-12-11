"""Interactive Super Admin creation (no hardcoded passwords)."""

from __future__ import annotations

from getpass import getpass

from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import transaction

from apps.accounts.models import (
    AccountStatus,
    AdministratorProfile,
    User,
    UserRole,
)
from apps.core.models import Organization


def _split_full_name(full_name: str) -> tuple[str, str]:
    parts = full_name.strip().split(maxsplit=1)
    if not parts or not parts[0]:
        raise CommandError("Full name is required.")
    first_name = parts[0]
    last_name = parts[1] if len(parts) > 1 else ""
    return first_name, last_name


class Command(BaseCommand):
    help = "Create a Super Admin with administrator profile (interactive)."

    def handle(self, *args, **options):
        full_name = input("Full name: ").strip()
        first_name, last_name = _split_full_name(full_name)

        raw_email = input("Email address: ").strip()
        if not raw_email:
            raise CommandError("Email address is required.")
        email = User.objects.normalize_email(raw_email).lower()
        try:
            validate_email(email)
        except ValidationError as exc:
            raise CommandError(f"Invalid email address: {exc.messages[0]}") from exc

        password = getpass("Password: ")
        password2 = getpass("Confirm password: ")
        if not password:
            raise CommandError("Password is required.")
        if password != password2:
            raise CommandError("Passwords do not match.")

        org_default = "Urban Nexus"
        org_name = input(f"Organization name [{org_default}]: ").strip() or org_default

        candidate = User(
            email=email,
            first_name=first_name,
            last_name=last_name,
        )
        try:
            validate_password(password, user=candidate)
        except ValidationError as exc:
            raise CommandError("Password validation failed: " + "; ".join(exc.messages)) from exc

        with transaction.atomic():
            if User.objects.filter(email=email).exists():
                raise CommandError("An account with this email already exists.")

            org, _ = Organization.objects.get_or_create(
                name=org_name,
                defaults={"status": "active"},
            )

            user = User.objects.create_superuser(
                email=email,
                password=password,
                first_name=first_name,
                last_name=last_name,
                role=UserRole.SUPER_ADMIN,
                account_status=AccountStatus.ACTIVE,
                email_verified=True,
            )

            if AdministratorProfile.objects.filter(user=user).exists():
                raise CommandError("This user already has an administrator profile.")

            AdministratorProfile.objects.create(
                user=user,
                organization=org,
                department="Administration",
                administrator_role=UserRole.SUPER_ADMIN.label,
            )

            group, _ = Group.objects.get_or_create(name="Super Admin")
            user.groups.add(group)

        self.stdout.write(self.style.SUCCESS("Super Admin account created successfully."))
        self.stdout.write(f"  Email: {user.email}")
        self.stdout.write(f"  Name: {user.display_name}")
        self.stdout.write(f"  Role: {user.role}")
        self.stdout.write(f"  Organization: {org.name}")
        self.stdout.write(
            "Login UI is not wired yet (next phase). Use Django shell or upcoming login flow to authenticate."
        )