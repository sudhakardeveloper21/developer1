from django.conf import settings
from django.core.checks import Error, register

from config.email import validate_email_settings


@register()
def email_configuration_check(app_configs, **kwargs):
    errors = []
    settings_dict = {
        "EMAIL_BACKEND": settings.EMAIL_BACKEND,
        "EMAIL_HOST_USER": settings.EMAIL_HOST_USER,
        "EMAIL_HOST_PASSWORD": settings.EMAIL_HOST_PASSWORD,
        "DEFAULT_FROM_EMAIL": settings.DEFAULT_FROM_EMAIL,
        "EMAIL_USE_TLS": settings.EMAIL_USE_TLS,
        "EMAIL_USE_SSL": getattr(settings, "EMAIL_USE_SSL", False),
        "EMAIL_PORT": settings.EMAIL_PORT,
    }
    for message in validate_email_settings(settings_dict):
        errors.append(Error(message, id="core.E001"))
    return errors