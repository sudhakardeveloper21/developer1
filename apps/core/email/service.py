"""Centralized transactional email delivery (HTML + plain text)."""

from __future__ import annotations

import logging
from email.utils import formataddr
from typing import Any, Mapping, Sequence

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, get_connection
from django.template import TemplateDoesNotExist
from django.template.loader import render_to_string
from django.utils.html import strip_tags

from apps.core.email.results import EmailDeliveryResult
from apps.core.email.sanitize import mask_recipients, sanitize_error_message

logger = logging.getLogger("apps.core.email")


class EmailSendError(Exception):
    """Raised when ``raise_on_failure`` is True and delivery fails."""

    def __init__(self, result: EmailDeliveryResult):
        self.result = result
        super().__init__(result.error_message or "Email delivery failed")


class EmailService:
    """
    Reusable outbound email API for OTP, invitations, orders, tasks, etc.

    Uses the configured Django ``EMAIL_BACKEND`` only — never falls back to console/SMTP.
    """

    def __init__(self, *, connection=None):
        self._connection = connection

    def send_template_email(
        self,
        *,
        template_base: str,
        subject: str,
        to: str | Sequence[str],
        context: Mapping[str, Any] | None = None,
        from_email: str | None = None,
        sender_name: str | None = None,
        reply_to: Sequence[str] | None = None,
        raise_on_failure: bool = False,
    ) -> EmailDeliveryResult:
        recipients = self._normalize_recipients(to)
        if not recipients:
            result = EmailDeliveryResult(
                success=False,
                subject=subject,
                recipients=(),
                backend=settings.EMAIL_BACKEND,
                error_type="ValidationError",
                error_message="At least one recipient is required.",
            )
            self._log_result(result)
            if raise_on_failure:
                raise EmailSendError(result)
            return result

        ctx = dict(context or {})
        ctx.setdefault("app_url", getattr(settings, "APP_URL", ""))
        ctx.setdefault("product_name", getattr(settings, "PRODUCT_NAME", "Content Club"))

        html_template = self._template_name(template_base, "html")
        text_template = self._template_name(template_base, "txt")

        try:
            html_body = render_to_string(html_template, ctx)
        except TemplateDoesNotExist as exc:
            result = self._failure_result(
                subject=subject,
                recipients=recipients,
                error_type=exc.__class__.__name__,
                error_message=f"HTML template not found: {html_template}",
            )
            self._log_result(result)
            if raise_on_failure:
                raise EmailSendError(result) from exc
            return result

        try:
            text_body = render_to_string(text_template, ctx)
        except TemplateDoesNotExist:
            text_body = strip_tags(html_body).strip()

        from_header = self._format_from(from_email, sender_name)
        backend_name = settings.EMAIL_BACKEND

        try:
            connection = self._connection or get_connection(fail_silently=False)
            message = EmailMultiAlternatives(
                subject=subject,
                body=text_body,
                from_email=from_header,
                to=recipients,
                reply_to=list(reply_to) if reply_to else None,
                connection=connection,
            )
            message.attach_alternative(html_body, "text/html")
            sent_count = message.send(fail_silently=False)
            success = sent_count > 0
            result = EmailDeliveryResult(
                success=success,
                subject=subject,
                recipients=tuple(recipients),
                backend=backend_name,
                message_id=getattr(message, "extra_headers", {}).get("Message-ID"),
                metadata={"sent_count": str(sent_count)},
            )
            if not success:
                result = EmailDeliveryResult(
                    success=False,
                    subject=subject,
                    recipients=tuple(recipients),
                    backend=backend_name,
                    error_type="SendError",
                    error_message="Mail backend reported zero messages sent.",
                )
        except Exception as exc:
            result = self._failure_result(
                subject=subject,
                recipients=recipients,
                error_type=exc.__class__.__name__,
                error_message=sanitize_error_message(str(exc)),
            )
            self._log_result(result, exc=exc)
            if raise_on_failure:
                raise EmailSendError(result) from exc
            return result

        self._log_result(result)
        if raise_on_failure and not result.success:
            raise EmailSendError(result)
        return result

    @staticmethod
    def _normalize_recipients(to: str | Sequence[str]) -> list[str]:
        if isinstance(to, str):
            items = [to]
        else:
            items = list(to)
        return [addr.strip().lower() for addr in items if addr and str(addr).strip()]

    def _template_name(self, base: str, kind: str) -> str:
        base = base.strip()
        if base.endswith(".html"):
            base = base[: -len(".html")]
        elif base.endswith(".txt"):
            base = base[: -len(".txt")]
        return f"emails/{base}.{kind}" if not base.startswith("emails/") else f"{base}.{kind}"

    def _format_from(self, from_email: str | None, sender_name: str | None) -> str:
        address = (from_email or settings.DEFAULT_FROM_EMAIL or "").strip()
        name = (sender_name or getattr(settings, "EMAIL_SENDER_NAME", "") or "").strip()
        if name and address:
            return formataddr((name, address))
        return address

    def _failure_result(
        self,
        *,
        subject: str,
        recipients: list[str],
        error_type: str,
        error_message: str,
    ) -> EmailDeliveryResult:
        return EmailDeliveryResult(
            success=False,
            subject=subject,
            recipients=tuple(recipients),
            backend=settings.EMAIL_BACKEND,
            error_type=error_type,
            error_message=error_message,
        )

    def _log_result(self, result: EmailDeliveryResult, exc: Exception | None = None) -> None:
        masked = mask_recipients(list(result.recipients))
        if result.success:
            logger.info(
                "Email sent subject=%r recipients=%s backend=%s",
                result.subject,
                masked,
                result.backend,
            )
            return
        logger.warning(
            "Email failed subject=%r recipients=%s backend=%s error_type=%s error=%s",
            result.subject,
            masked,
            result.backend,
            result.error_type,
            result.error_message,
            exc_info=exc is not None,
        )