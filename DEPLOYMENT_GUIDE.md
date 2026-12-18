# Deployment guide

Do not deploy until the owner approves.

## Production settings

Set these in the host environment, not in Git:

- `DJANGO_DEBUG=False`
- a unique `DJANGO_SECRET_KEY`
- `DJANGO_ALLOWED_HOSTS`
- `CSRF_TRUSTED_ORIGINS` if the host requires it
- PostgreSQL `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`
- Gmail SMTP variables already used by this project
- `APP_URL` set to the public HTTPS domain

Then:

```bash
python manage.py check --deploy
python manage.py migrate
python manage.py collectstatic --noinput
gunicorn config.wsgi:application
```

Put Nginx in front of Gunicorn, terminate HTTPS, and keep `media/` private. Serve uploaded contracts and deliverables only through the authenticated download views.

Back up PostgreSQL before each release.

Scheduled demo jobs, if used:

```bash
python manage.py run_demo_jobs
```

This command sends no email or WhatsApp.
