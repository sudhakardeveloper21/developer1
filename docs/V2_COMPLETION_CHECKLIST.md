# Version 2 completion checklist

Use with acceptance criteria in the V2 master specification. Check items only after automated tests pass.

- [ ] Migrations clean on SQLite and PostgreSQL
- [ ] `create_super_admin` interactive command
- [ ] Password login + role redirect
- [ ] OTP send / verify / resend
- [ ] Forgot / reset password
- [ ] Persistent sessions (30-day rolling)
- [ ] CSRF POST logout
- [ ] RBAC on all protected views
- [ ] Add Client / Employee / Administrator → DB
- [ ] Add Order / Task → DB + listings
- [ ] File uploads + authorized download
- [ ] Profile save + image upload
- [ ] Dashboard KPIs from DB (demo charts labeled)
- [ ] Django test suite complete
- [ ] Playwright regression suite
- [ ] Documentation updated
- [ ] Gmail SMTP verified manually via `test_smtp` (blocked until developer configures `.env`)