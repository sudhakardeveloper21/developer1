"""Post-migration schema verification (no credentials printed)."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import django

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.conf import settings
from django.db import connection


REQUIRED_TABLES = {
    "accounts_user",
    "accounts_administratorprofile",
    "accounts_employeeprofile",
    "accounts_clientprofile",
    "accounts_otpchallenge",
    "core_organization",
    "core_service",
    "core_package",
    "core_sequencecounter",
    "core_activitylog",
    "core_attachment",
    "orders_order",
    "tasks_task",
    "django_session",
    "auth_group",
    "auth_permission",
    "django_content_type",
    "django_migrations",
}


def main() -> int:
    user_model = settings.AUTH_USER_MODEL
    print(f"AUTH_USER_MODEL={user_model}")
    assert user_model == "accounts.User"

    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT tablename FROM pg_tables
            WHERE schemaname = 'public'
            ORDER BY tablename
            """
        )
        tables = [row[0] for row in cursor.fetchall()]
        cursor.execute("SELECT current_user, current_database()")
        db_user, db_name = cursor.fetchone()
        cursor.execute(
            """
            SELECT COUNT(*) FROM information_schema.table_constraints
            WHERE constraint_schema = 'public' AND constraint_type = 'FOREIGN KEY'
            """
        )
        fk_count = cursor.fetchone()[0]
        cursor.execute(
            """
            SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public'
            """
        )
        index_count = cursor.fetchone()[0]

    print(f"DATABASE={db_name}")
    print(f"USER={db_user}")
    print(f"TABLE_COUNT={len(tables)}")
    print(f"FK_CONSTRAINT_COUNT={fk_count}")
    print(f"INDEX_COUNT={index_count}")
    missing = sorted(REQUIRED_TABLES - set(tables))
    if missing:
        print("MISSING_REQUIRED_TABLES=" + ",".join(missing))
        return 1
    print("REQUIRED_TABLES_OK=True")
    print("TABLES_START")
    for name in tables:
        print(name)
    print("TABLES_END")
    return 0


if __name__ == "__main__":
    sys.exit(main())