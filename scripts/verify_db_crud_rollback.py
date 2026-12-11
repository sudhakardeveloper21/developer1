"""CRUD smoke test inside a rolled-back transaction (no persistent test data)."""

from __future__ import annotations

import os
import sys
from decimal import Decimal
from pathlib import Path

import django

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.db import IntegrityError, transaction

from apps.accounts.models import ClientProfile, EmployeeProfile, User, UserRole
from apps.core.models import Organization, Package, SequenceCounter, Service
from apps.orders.models import Order
from apps.tasks.models import Task


def _cleanup_prior_verify_rows() -> None:
    """Remove rows from earlier failed verification runs."""
    Organization.objects.filter(name="__v2_verify_org__").delete()
    User.objects.filter(email__startswith="v2-verify-").delete()
    Service.objects.filter(slug="__v2-verify-svc__").delete()


def main() -> int:
    errors: list[str] = []
    _cleanup_prior_verify_rows()

    with transaction.atomic():
        org = Organization.objects.create(name="__v2_verify_org__", status="active")
        svc = Service.objects.create(slug="__v2-verify-svc__", name="Verify Service")
        pkg = Package.objects.create(
            service=svc,
            slug="__v2-verify-pkg__",
            name="Verify Package",
            base_price=Decimal("100.00"),
        )

        user_client = User.objects.create_user(
            email="v2-verify-client@example.invalid",
            password="Test-Pass-Word-123!",
            first_name="Verify",
            last_name="Client",
            role=UserRole.CLIENT,
        )
        if not user_client.check_password("Test-Pass-Word-123!"):
            errors.append("password_hash")

        user_emp = User.objects.create_user(
            email="v2-verify-employee@example.invalid",
            password="Test-Pass-Word-123!",
            first_name="Verify",
            last_name="Employee",
            role=UserRole.PRODUCER,
        )
        emp = EmployeeProfile.objects.create(
            user=user_emp,
            organization=org,
            public_id="UNX-EMP-VERIFY",
            department="QA",
            designation="Producer",
        )
        client = ClientProfile.objects.create(
            user=user_client,
            organization=org,
            public_id="CLT-VERIFY",
            company_name="Verify Co",
            assigned_account_manager=emp,
        )

        order = Order.objects.create(
            public_id="CC-ORD-VERIFY",
            organization=org,
            client=client,
            service=svc,
            package=pkg,
            total=Decimal("100.00"),
            created_by=user_emp,
        )
        task = Task.objects.create(
            public_id="CC-TASK-VERIFY",
            organization=org,
            order=order,
            client=client,
            assigned_employee=emp,
            title="Verify task",
            service=svc,
            created_by=user_emp,
        )

        seq = SequenceCounter.next_value("__v2_verify__")
        if seq < 1:
            errors.append("sequence_counter")

        Order.objects.get(pk=order.pk)
        Task.objects.get(pk=task.pk)

        try:
            User.objects.create_user(
                email="v2-verify-client@example.invalid",
                password="x",
                first_name="Dup",
                last_name="User",
                role=UserRole.CLIENT,
            )
            errors.append("duplicate_email_not_rejected")
        except IntegrityError:
            pass

        transaction.set_rollback(True)

    if errors:
        print("CRUD_ERRORS=" + ",".join(errors))
        return 1
    print("CRUD_ROLLBACK=OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())