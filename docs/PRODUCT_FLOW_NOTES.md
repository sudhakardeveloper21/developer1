# Product flow notes (Urban Nexus — Content Club)

Captured from product direction (Dec 2025). Use this as the source of truth for **planned** checkout → auth behavior.

## Three dashboards (roles)

| Product name | App surface | Roles (technical) |
|--------------|-------------|-------------------|
| **Admin** | Internal CRM `/crm` | `super_admin`, `studio_manager` (admin-level ops) |
| **Employee** | Internal CRM `/crm` | `sales_executive`, `account_manager`, `producer`, `quality_analyst`, etc. |
| **Client** | Client portal `/portal` | `client` |

Staff and admin share the **CRM**; clients use the **portal** only.

---

## Part 1 — Storefront → checkout (mostly done)

**Flow**

1. Marketing / home page → user chooses **pricing / package**.
2. Redirect to **checkout** (`/checkout?package=…`) — brief step (brand, category, assets, platforms, etc.) as in the checkout UI.
3. **Payment** step (Razorpay in production).

**Current implementation (interim)**

- Checkout brief + order creation API exists.
- **Demo mode:** `PAYMENT_MODE=demo` — button places a **demo order** (no Razorpay), redirects to success; user must be a signed-in **client** in demo mode today.
- **Production Razorpay:** UI can show “Pay with Razorpay”; wiring to live keys is staged for later.

**Pending (agreed)**

- Email delivery (Resend SMTP in Supabase for auth; optional app email for invoices).
- Sort email / rate limits before full UAT.

---

## Part 2 — After successful payment (planned — not fully built)

**Intended client journey**

1. Client completes **real** payment (Razorpay).
2. System creates/links **client** user in Supabase Auth + `public.users` + `clients` + order.
3. Client receives **sign-in email** (magic link) to the address used at checkout.
4. Client **clicks magic link** → lands in app (e.g. `/auth/callback`) → redirected to **client portal dashboard**.
5. On **first visit**, client is prompted to **set a password** (account recovery enabled).
6. **Forgot password / reset password** uses the **same email link pattern** (Supabase Auth recovery / invite), then set new password → portal.

**Same pattern for**

- First login after purchase.
- Forgot password.
- Reset password.

**Not in scope for “now”**

- Demo checkout continues to use **demo order + existing login** (OTP on `/login` for staff; client login as implemented).
- Full magic-link + password onboarding triggers **after Razorpay success** — to be implemented when payment goes live.

---

## Part 3 — Sign-in options (decided)

**All registered users (admin, employee, client)** can choose either:

| Method | Flow |
|--------|------|
| **Verification code (OTP)** | Email → numeric code → dashboard (`shouldCreateUser: false`) |
| **Password** | Email + password → dashboard |

**Password lifecycle**

- **First time / after checkout:** magic link from email → `/auth/update-password` → set password → dashboard (post-payment automation in Part 2).
- **Forgot password:** “Forgot password?” on login → reset email → same **update password** page → dashboard.

Users may switch between OTP and password on every login; both require an existing Supabase + `public.users` profile.

---

## Implementation checklist (when starting Part 2)

- [ ] Razorpay webhook: mark order paid, idempotent.
- [ ] On paid: create or link `auth.users` + `public.users` (`role = client`) + `clients` row.
- [ ] Send Supabase **invite** or **magic link** / recovery email to checkout email (via Resend SMTP).
- [ ] First-login route: force password set (`updateUser` / Supabase password setup UX).
- [ ] Forgot / reset: standard Supabase `resetPasswordForEmail` + redirect URL on production app.
- [ ] Do not weaken staff OTP-only flow.
- [ ] Site URL + redirect URLs in Supabase include `/auth/callback`, password reset paths.

---

## Related docs

- `docs/RESEND_SUPABASE_SETUP.md` — SMTP for auth emails.
- `AUTHENTICATION_GUIDE.md` — what is implemented today (OTP staff login).
- `ROUTE_AUDIT.md` — routes for `/crm`, `/portal`, checkout.