"""Load .env into os.environ for local development (no extra dependencies)."""

from __future__ import annotations

import os
from pathlib import Path


def load_dotenv(path: Path | None = None) -> None:
    if path is None:
        path = Path(__file__).resolve().parent.parent / ".env"
    if not path.is_file():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


def env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.lower() in {"1", "true", "yes", "on"}


def env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw == "":
        return default
    return int(raw)


def parse_database_url(url: str, base_dir: Path) -> dict:
    if url.startswith("sqlite:///"):
        rel = url.replace("sqlite:///", "", 1)
        name = rel if os.path.isabs(rel) else base_dir / rel
        return {"ENGINE": "django.db.backends.sqlite3", "NAME": name}
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        from urllib.parse import urlparse

        parsed = urlparse(url)
        return {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": parsed.path.lstrip("/"),
            "USER": parsed.username or "",
            "PASSWORD": parsed.password or "",
            "HOST": parsed.hostname or "",
            "PORT": str(parsed.port or ""),
            "CONN_MAX_AGE": env_int("DB_CONN_MAX_AGE", 60),
            "OPTIONS": {"sslmode": os.environ.get("DB_SSLMODE", "prefer")},
        }
    raise ValueError(f"Unsupported DATABASE_URL scheme: {url}")


def _postgres_from_env() -> dict:
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ["DB_NAME"],
        "USER": os.environ.get("DB_USER", ""),
        "PASSWORD": os.environ.get("DB_PASSWORD", ""),
        "HOST": os.environ.get("DB_HOST", "127.0.0.1"),
        "PORT": os.environ.get("DB_PORT", "5432"),
        "CONN_MAX_AGE": env_int("DB_CONN_MAX_AGE", 60),
        "OPTIONS": {"sslmode": os.environ.get("DB_SSLMODE", "prefer")},
    }


def database_settings(base_dir: Path) -> dict:
    """PostgreSQL only — credentials from DB_* or postgresql DATABASE_URL (.env)."""
    if os.environ.get("DB_NAME"):
        return _postgres_from_env()
    url = (os.environ.get("DATABASE_URL") or "").strip()
    if url.startswith("postgres://") or url.startswith("postgresql://"):
        return parse_database_url(url, base_dir)
    raise ValueError(
        "PostgreSQL is required. Set DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, and DB_PORT in .env "
        "(or DATABASE_URL with a postgresql:// scheme). SQLite fallback is disabled for V2."
    )