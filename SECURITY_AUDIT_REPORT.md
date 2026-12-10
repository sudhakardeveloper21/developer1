# Security audit report — Content Club CRM

**Date:** 2026-12-10  
**Production:** https://sunny-yellowgreen-hedgehog-44.hostingersite.com  
**Repository:** sudhakardeveloper21/content-club-crm  

## Executive summary

| Metric | Before (npm audit) | After this patch |
|--------|-------------------|------------------|
| **Total advisory chains** | 9 (Hostinger UI often counts ~21 individual CVE/GHSA rows) | 7 |
| **Production (`npm audit --omit=dev`)** | 3 (postcss via `next`, zod) | **1** (zod only) |
| **Critical** | 2 (tinypool via vitest — **dev only**) | 2 (dev only; see follow-up) |
| **High** | 3 | 1 prod + 1 dev |

Evidence captured with `npm audit`, `npm audit --omit=dev`, and `npm-audit.json` (local, not committed).

## Phase 1 — Findings (original)

### Production-relevant

| Package | Installed | Severity | Advisories | Fix version | Notes |
|---------|-----------|----------|------------|-------------|-------|
| **postcss** (nested under **next**) | 8.4.31 | High | GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849 | **8.5.34+** | Next 15.5.29 bundles old PostCSS; patched via **`overrides`** |
| **zod** | 3.25.76 | High | GHSA-mrhx-c7xc-m3w5 | **4.6.7** | Memory exhaustion on oversized validated collections; **requires Zod 4 migration** |

### Development-only (not in production bundle / not on Hostinger runtime path)

| Package | Installed | Severity | Advisories | Fix |
|---------|-----------|----------|------------|-----|
| **tinypool** | 1.1.1 | Critical | GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr | vitest **≥4.1.12** |
| **@vitest/mocker** | 2.1.9 | Moderate | GHSA-82fw-gwwq-j7x8, GHSA-qxg6-89mg-rqv8 | vitest **≥4.1.12** |
| **esbuild** | ≤0.24.2 | Moderate | GHSA-67mh-4wv8-2f99 | via vitest/vite upgrade |
| **vite** / **vite-node** | via vitest 2.x | Moderate/High | path traversal in dev deps | vitest **≥4.1.12** |

### Framework versions (already current within Next 15 line)

- **next:** 15.5.29 (latest 15.x at audit time; not upgraded to 16.x to avoid breaking changes)
- **react / react-dom:** 19.x
- **@supabase/ssr:** 0.5.2, **@supabase/supabase-js:** 2.47.x (no advisories in npm audit at audit time)

Optional integrations (**razorpay**, **resend**) had **no** entries in npm audit and are **not** imported by auth routes.

## Phase 2 — Patches applied (this commit)

1. **`package.json` `overrides`:** force **`postcss@8.5.34`** tree-wide (fixes nested `next` PostCSS).
2. **`devDependencies.postcss`:** pinned **8.5.34** (matches override; avoids `EOVERRIDE` conflict).
3. **`package-lock.json`:** `next` dependency postcss entry updated to **8.5.34**.

### Not applied in this commit (documented follow-up)

| Item | Reason |
|------|--------|
| **zod → 4.6.7** | Major semver; `npm install` resolver errors in this environment when combined with other bumps; requires code + `@hookform/resolvers` compatibility pass |
| **vitest → 4.1.12** | Major semver; upgrade locally/CI with `npm install vitest@4.1.12 --save-dev` then run `npm test` |
| **next → 16.x** | Avoided; not required once PostCSS is overridden |

### Mitigation for remaining **zod** (until v4)

- API routes use bounded payloads (forms/JSON); avoid unbounded array validation on user-controlled megabyte inputs.
- Prefer `max()` on strings/arrays in new schemas.

## Phase 3 — Authentication (separate track; not “fixed” by deps)

| Issue | Root cause (confirmed) | Fix commit |
|-------|------------------------|------------|
| HTTP 500 on `complete-sign-in` | Uncaught `TypeError: Invalid URL` when `NEXT_PUBLIC_APP_URL` was a **bare hostname** (no `https://`) | **38aa575** |
| Missing secrets | `SESSION_SECRET` / service role → throws before try/catch | **755831c** |

Production OTP/password success was **not** re-verified end-to-end in this audit session. Verify after deploy:

- `/api/auth/whoami` → `config.sessionSecretSet`, `config.resolvedAppUrl` with `https://`
- OTP login → 303 redirect, `cc_session` cookie, CRM/portal navigation

## Phase 5 — Testing (this environment)

| Command | Result |
|---------|--------|
| `npm audit` (before postcss patch) | 9 vulnerabilities |
| `npm audit --omit=dev` (after postcss patch) | **1 high** (zod) |
| `npm run build` | Run on Hostinger / locally after `npm ci` (local `npm ci` was slow in agent environment) |
| `npm test` | Pending vitest upgrade |

## Phase 6 — Deployment

After push: Hostinger **Redeploy** from `main`; build `npm ci && npm run build` (or `npm install` if lock/package.json versions diverge on vitest/zod follow-up).

Required env (auth): `NEXT_PUBLIC_APP_URL` (full `https://…` URL), `SESSION_SECRET`, Supabase keys, `SUPABASE_SERVICE_ROLE_KEY`.

## Remaining risks

1. **zod 3.x** — GHSA-mrhx-c7xc-m3w5 until upgraded to **4.6.7+**.
2. **vitest 2.x / tinypool** — critical advisories affect **developers running tests only**, not production Node server.
3. Hostinger scanner may still flag devDependencies if it does not omit dev trees.

## Files changed (security patch)

- `package.json` — `overrides.postcss`, `postcss` devDependency pin
- `package-lock.json` — postcss resolution for `next`
- `SECURITY_AUDIT_REPORT.md` — this document

## Deployment commit

**`0b221eb`** — `security: patch postcss via npm overrides for Next.js bundle.`