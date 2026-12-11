"""Verify Super Admin accounts and authentication backend (read-only / safe prompts)."""

from __future__ import annotations

from django.contrib.auth import authenticate
from django.core.management.base import BaseCommand
from django.db import connection

from apps.accounts.models import AdministratorProfile, User, UserRole


class Command(BaseCommand):
    help = "Report Super Admin readiness and optionally test password authentication for one email."

    def add_arguments(self, parser):
        parser.add_argument(
            "--test-auth",
            action="store_true",
            help="Prompt for password once to verify authenticate() for a given email (not stored).",
        )

    def handle(self, *args, **options):
        with connection.cursor() as cursor:
            cursor.execute("SELECT current_database(), current_user")
            db_name, db_user = cursor.fetchone()

        self.stdout.write(f"Database: {db_name}")
        self.stdout.write(f"Database user: {db_user}")

        super_admins = User.objects.filter(
            role=UserRole.SUPER_ADMIN,
            is_superuser=True,
            is_staff=True,
            is_active=True,
        ).order_by("email")

        self.stdout.write(f"Super Admin accounts (active): {super_admins.count()}")
        for user in super_admins:
            profile = getattr(user, "administrator_profile", None)
            has_profile = bool(
                AdministratorProfile.objects.filter(user=user).exists()
            )
            self.stdout.write(
                f"  - {user.email} | profile={'yes' if has_profile else 'MISSING'} "
                f"| org={profile.organization.name if profile else 'n/a'}"
            )
            self.stdout.write(f"    is_superuser={user.is_superuser} is_staff={user.is_staff} role={user.role}")

        if options["test_auth"]:
            if not super_admins.exists():
                self.stdout.write(self.style.WARNING("No Super Admin to test."))
                return
            email = input("Email to test: ").strip().lower()
            from getpass import getpass

            password = getpass("Password: ")
            auth_user = authenticate(
                request=None,
                username=email,
                password=password,
            )
            if auth_user and auth_user.is_superuser:
                self.stdout.write(self.style.SUCCESS("authenticate(): OK for Super Admin"))
            else:
                self.stdout.write(self.style.ERROR("authenticate(): failed"))