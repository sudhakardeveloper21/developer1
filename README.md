# Content Club CRM & Client Portal v1.0

Monolithic Next.js 15 application for **Urban Nexus Content Club**:

- Public storefront (`/`)
- Internal CRM (`/crm`) — seven staff roles
- Client portal (`/portal`) — mobile-first

Stack: TypeScript, Tailwind, Supabase (Auth, Postgres, Storage, RLS), Razorpay, Resend, WhatsApp (outbox), Vercel Cron.

## Prerequisites

- Node.js 20+
- npm
- Supabase project
- Razorpay test account (for payments)

## Quick start

1. Copy `.env.example` → `.env.local` and fill values.
2. Install dependencies:

```bash
npm install
```

3. Apply database migrations (Supabase CLI or SQL editor):

```bash
supabase db push
# or run files in supabase/migrations/ in order
```

4. Create storage buckets `private-uploads` (private) in Supabase.

5. Run dev server:

```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000).

## Initial admin & test accounts

See [docs/DEV_SEED.md](docs/DEV_SEED.md). **Never** commit real passwords; use Supabase Auth invite + `users` row linking.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript |
| `npm run test` | Vitest unit tests |
| `npm run test:e2e` | Playwright |

## Documentation

- [TASKS.md](TASKS.md) — implementation checklist
- [BLOCKERS.md](BLOCKERS.md) — business / integration gaps
- [DEPLOYMENT.md](DEPLOYMENT.md) — Vercel + Supabase
- [SECURITY.md](SECURITY.md) — security model

## Brand

- Navy `#163C6D`, accent `#6E95D1`, cream `#F6EDED`, CRM bg `#F3F4F8`
- Font: Poppins