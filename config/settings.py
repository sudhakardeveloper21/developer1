"""
Django settings for Content Club by Urban Nexus (V2 backend).
"""

import os
import sys
from pathlib import Path

from config.email import build_email_settings, ensure_email_settings_valid
from config.env import database_settings, env_bool, env_int, load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or os.environ.get(
    "SECRET_KEY",
    "django-insecure-v1-ui-only-change-before-production",
)

DEBUG = env_bool("DJANGO_DEBUG", env_bool("DEBUG", True))
DEMO_PAYMENT_SIMULATION = DEBUG or ("test" in sys.argv)

ALLOWED_HOSTS = [
    h.strip()
    for h in os.environ.get(
        "DJANGO_ALLOWED_HOSTS",
        os.environ.get("ALLOWED_HOSTS", "localhost,127.0.0.1,testserver"),
    ).split(",")
    if h.strip()
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "apps.core",
    "apps.storefront",
    "apps.accounts",
    "apps.admin_portal",
    "apps.employee_portal",
    "apps.client_portal",
    "apps.orders",
    "apps.tasks",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "apps.core.middleware.DashboardAccessMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "apps.core.context_processors.site_context",
                "apps.admin_portal.context_processors.crm_form_choices",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {"default": database_settings(BASE_DIR)}
APPLICATION_DATABASE_NAME = DATABASES["default"]["NAME"]
_test_db = os.environ.get("DJANGO_TEST_DATABASE", "").strip()
if _test_db:
    if _test_db == DATABASES["default"]["NAME"]:
        raise ValueError(
            "DJANGO_TEST_DATABASE must not be the same as the application database (DB_NAME)."
        )
    DATABASES["default"].setdefault("TEST", {})
    DATABASES["default"]["TEST"]["NAME"] = _test_db
    DATABASES["default"]["TEST"]["MIRROR"] = None

AUTH_USER_MODEL = "accounts.User"

AUTHENTICATION_BACKENDS = [
    "apps.accounts.backends.EmailAuthBackend",
    "django.contrib.auth.backends.ModelBackend",
]

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "content-club-auth",
    }
}

LOGIN_RATE_LIMIT_ATTEMPTS = env_int("LOGIN_RATE_LIMIT_ATTEMPTS", 10)
LOGIN_RATE_LIMIT_WINDOW = env_int("LOGIN_RATE_LIMIT_WINDOW", 900)

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-in"
TIME_ZONE = os.environ.get("TIME_ZONE", "Asia/Kolkata")
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATICFILES_DIRS = [BASE_DIR / "static"]
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Sessions (V2 persistent login policy)
SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_AGE = env_int("SESSION_COOKIE_AGE", 60 * 60 * 24 * 30)
SESSION_EXPIRE_AT_BROWSER_CLOSE = False
SESSION_SAVE_EVERY_REQUEST = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_PATH = "/"
SESSION_COOKIE_SECURE = env_bool("SESSION_COOKIE_SECURE", False)
CSRF_COOKIE_SECURE = env_bool("CSRF_COOKIE_SECURE", False)
CSRF_TRUSTED_ORIGINS = [
    o.strip()
    for o in os.environ.get("CSRF_TRUSTED_ORIGINS", "").split(",")
    if o.strip()
]

APP_URL = os.environ.get("APP_URL", "http://127.0.0.1:8000").rstrip("/")

# Email (Gmail SMTP via .env — no silent console fallback when SMTP is configured)
_email = build_email_settings()
EMAIL_BACKEND = _email["EMAIL_BACKEND"]
EMAIL_HOST = _email["EMAIL_HOST"]
EMAIL_PORT = _email["EMAIL_PORT"]
EMAIL_USE_TLS = _email["EMAIL_USE_TLS"]
EMAIL_USE_SSL = _email["EMAIL_USE_SSL"]
EMAIL_TIMEOUT = _email["EMAIL_TIMEOUT"]
EMAIL_HOST_USER = _email["EMAIL_HOST_USER"]
EMAIL_HOST_PASSWORD = _email["EMAIL_HOST_PASSWORD"]
DEFAULT_FROM_EMAIL = _email["DEFAULT_FROM_EMAIL"]
EMAIL_SENDER_NAME = _email["EMAIL_SENDER_NAME"]
ensure_email_settings_valid(_email)

PRODUCT_NAME = os.environ.get("PRODUCT_NAME", "Content Club")

# OTP
OTP_EXPIRY_SECONDS = env_int("OTP_EXPIRY_SECONDS", 300)
OTP_RESEND_SECONDS = env_int("OTP_RESEND_SECONDS", 60)
OTP_MAX_ATTEMPTS = env_int("OTP_MAX_ATTEMPTS", 5)
OTP_REQUEST_RATE_LIMIT_ATTEMPTS = env_int("OTP_REQUEST_RATE_LIMIT_ATTEMPTS", 8)
OTP_VERIFY_RATE_LIMIT_ATTEMPTS = env_int("OTP_VERIFY_RATE_LIMIT_ATTEMPTS", 15)
OTP_RATE_LIMIT_WINDOW = env_int("OTP_RATE_LIMIT_WINDOW", 900)
PASSWORD_RESET_GRANT_SECONDS = env_int("PASSWORD_RESET_GRANT_SECONDS", 900)

if any(arg == "test" for arg in sys.argv):
    EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

# Upload limits (bytes)
UPLOAD_MAX_IMAGE_BYTES = env_int("UPLOAD_MAX_IMAGE_BYTES", 10 * 1024 * 1024)
UPLOAD_MAX_DOCUMENT_BYTES = env_int("UPLOAD_MAX_DOCUMENT_BYTES", 25 * 1024 * 1024)
UPLOAD_MAX_VIDEO_BYTES = env_int("UPLOAD_MAX_VIDEO_BYTES", 100 * 1024 * 1024)

LOGIN_URL = "accounts:login"
LOGIN_REDIRECT_URL = "accounts:post_login_redirect"
LOGOUT_REDIRECT_URL = "accounts:login"

V1_DEMO_MODE = env_bool("V1_DEMO_MODE", False)

if not DEBUG and SECRET_KEY.startswith("django-insecure"):
    print("FATAL: Set DJANGO_SECRET_KEY for production.", file=sys.stderr)
    sys.exit(1)

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = env_int("SECURE_HSTS_SECONDS", 31536000)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = "same-origin"
    X_FRAME_OPTIONS = "DENY"

_LOG_DIR = BASE_DIR / "logs"
_LOG_DIR.mkdir(exist_ok=True)
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "console": {"class": "logging.StreamHandler"},
        "file": {
            "class": "logging.FileHandler",
            "filename": str(_LOG_DIR / "content-club.log"),
        },
    },
    "loggers": {
        "apps.core.email": {"handlers": ["console", "file"], "level": "INFO", "propagate": False},
        "apps.accounts.otp": {"handlers": ["console", "file"], "level": "INFO", "propagate": False},
        "django.request": {"handlers": ["console", "file"], "level": "ERROR", "propagate": False},
    },
    "root": {"handlers": ["console", "file"], "level": "INFO"},
}