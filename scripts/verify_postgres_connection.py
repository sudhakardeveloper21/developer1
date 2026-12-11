"""One-off PostgreSQL connection verification (no secrets printed)."""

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


def main() -> int:
    cfg = settings.DATABASES["default"]
    engine = cfg["ENGINE"]
    print(f"ENGINE={engine}")
    if "postgresql" not in engine:
        print("ERROR: Expected PostgreSQL backend.")
        return 1

    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT version()")
            version_line = cursor.fetchone()[0]
            cursor.execute("SELECT current_database(), current_user, current_schema()")
            database, username, schema = cursor.fetchone()
            cursor.execute(
                """
                SELECT
                    has_schema_privilege(current_user, current_schema(), 'CREATE'),
                    has_database_privilege(current_user, current_database(), 'CREATE'),
                    has_database_privilege(current_user, current_database(), 'CONNECT')
                """
            )
            schema_create, db_create, db_connect = cursor.fetchone()
            cursor.execute(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = %s",
                [schema],
            )
            table_count = cursor.fetchone()[0]
    except Exception as exc:
        print(f"CONNECTION=FAILED")
        print(f"ERROR={type(exc).__name__}: {exc}")
        return 1

    print(f"POSTGRES_VERSION={version_line.split(',')[0]}")
    print(f"DATABASE={database}")
    print(f"USER={username}")
    print(f"SCHEMA={schema}")
    print(f"PRIV_SCHEMA_CREATE={schema_create}")
    print(f"PRIV_DB_CREATE={db_create}")
    print(f"PRIV_DB_CONNECT={db_connect}")
    print(f"TABLES_IN_SCHEMA={table_count}")
    print("CONNECTION=OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())