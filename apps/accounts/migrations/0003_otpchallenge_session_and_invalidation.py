# Generated manually for Phase 6 OTP authentication

from django.db import migrations, models
from django.utils import timezone


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="otpchallenge",
            name="session_key",
            field=models.CharField(blank=True, db_index=True, max_length=40),
        ),
        migrations.AddField(
            model_name="otpchallenge",
            name="invalidated_at",
            field=models.DateTimeField(blank=True, db_index=True, null=True),
        ),
        migrations.AlterField(
            model_name="otpchallenge",
            name="last_sent_at",
            field=models.DateTimeField(default=timezone.now),
        ),
        migrations.AddIndex(
            model_name="otpchallenge",
            index=models.Index(fields=["session_key", "purpose", "consumed_at"], name="accounts_ot_session_6f0a8a_idx"),
        ),
    ]