# Release checklist

- [ ] Owner approved deployment
- [ ] Owner approved any GitHub push
- [ ] `DEBUG=False`
- [ ] Secret key is not the development default
- [ ] `APP_URL` is the public domain
- [ ] Migrations applied
- [ ] Static files collected
- [ ] Database backup taken
- [ ] Demo seed not run on production
- [ ] Super Admin credentials unchanged
- [ ] SMTP tested with a real staff address
- [ ] Activation link opens `/activate/<token>/`
