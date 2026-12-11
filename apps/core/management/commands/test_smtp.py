"""Send a single test email using the configured SMTP backend (credentials from .env only)."""

from django.core.management.base import BaseCommand, CommandError

from apps.core.email import EmailService


class Command(BaseCommand):
    help = "Send a test email through the configured EMAIL_BACKEND (e.g. Gmail SMTP)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--to",
            required=True,
            help="Recipient email address for the test message.",
        )

    def handle(self, *args, **options):
        recipient = (options["to"] or "").strip()
        if not recipient or "@" not in recipient:
            raise CommandError("Provide a valid recipient with --to.")

        service = EmailService()
        result = service.send_template_email(
            template_base="system_test",
            subject="Content Club — SMTP test",
            to=recipient,
            context={},
            raise_on_failure=False,
        )

        if result.success:
            self.stdout.write(self.style.SUCCESS(f"Test email sent to {recipient}."))
            self.stdout.write(f"Backend: {result.backend}")
            return

        self.stderr.write(self.style.ERROR("Test email failed."))
        self.stderr.write(f"Backend: {result.backend}")
        if result.error_type:
            self.stderr.write(f"Error type: {result.error_type}")
        if result.error_message:
            self.stderr.write(f"Detail: {result.error_message}")
        raise CommandError("SMTP test failed — see log output above (credentials are not printed).")