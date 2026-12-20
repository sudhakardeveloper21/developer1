# Production acceptance checklist

## Local release checks

- [x] Source, MySQL, private files and environment backups created outside the repository
- [x] `django-stable-backup` preserved
- [x] Production branch contains the React and Node.js application at the repository root
- [x] Obsolete Django application files removed from the production branch
- [x] Clean `npm ci`
- [x] Prisma validation
- [x] TypeScript build
- [x] Vitest
- [x] Playwright
- [x] Production build
- [x] Node.js 24 smoke test
- [x] `npm audit`

## Hostinger checks

Run these only after Hostinger deployment. None of these production checks are marked passed.

- [ ] HTTPS homepage
- [ ] Subscription enquiry and confirmation email
- [ ] Activation email and client activation
- [ ] Login, logout and immediate login again
- [ ] All seven roles
- [ ] Client order and task creation
- [ ] Document upload
- [ ] Employee assignment and production
- [ ] Quality review and rejection loop
- [ ] Client delivery and approval
- [ ] Profile picture, DOB and birthday greeting
- [ ] Password-change email
- [ ] Manual payments, contracts and reports
- [ ] Organization isolation and private file access
- [ ] Restart persistence and `/api/health`
