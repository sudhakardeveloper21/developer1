"""Tests for create_super_admin command logic (uses rolled-back transactions)."""

from unittest.mock import patch

from django.contrib.auth import authenticate
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from apps.accounts.models import AdministratorProfile, User, UserRole
from apps.core.models import Organization


class CreateSuperAdminCommandTests(TestCase):
    def test_creates_super_admin_with_profile_and_rejects_duplicate(self):
        prompts = ["Isha Patel", "super@test.example.invalid", "Urban Nexus Test"]
        with patch("builtins.input", side_effect=prompts):
            with patch(
                "apps.accounts.management.commands.create_super_admin.getpass",
                side_effect=["Str0ng-Pass-W0rd!", "Str0ng-Pass-W0rd!"],
            ):
                call_command("create_super_admin")

        user = User.objects.get(email="super@test.example.invalid")
        self.assertTrue(user.is_superuser)
        self.assertTrue(user.is_staff)
        self.assertTrue(user.is_active)
        self.assertEqual(user.role, UserRole.SUPER_ADMIN)
        self.assertTrue(AdministratorProfile.objects.filter(user=user).exists())
        self.assertTrue(user.check_password("Str0ng-Pass-W0rd!"))
        self.assertIsNotNone(authenticate(username=user.email, password="Str0ng-Pass-W0rd!"))

        with patch("builtins.input", side_effect=["Other User", "super@test.example.invalid", "Org"]):
            with patch(
                "apps.accounts.management.commands.create_super_admin.getpass",
                side_effect=["Str0ng-Pass-W0rd!", "Str0ng-Pass-W0rd!"],
            ):
                with self.assertRaises(CommandError):
                    call_command("create_super_admin")

    def test_rejects_weak_password(self):
        with patch("builtins.input", side_effect=["Test User", "test2@test.example.invalid", "Org"]):
            with patch(
                "apps.accounts.management.commands.create_super_admin.getpass",
                side_effect=["123", "123"],
            ):
                with self.assertRaises(CommandError):
                    call_command("create_super_admin")
        self.assertFalse(User.objects.filter(email="test2@test.example.invalid").exists())