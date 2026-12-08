# Content Club v1.0 — Implementation Checklist

## Phase 1 — Foundation
- [x] Project scaffold (Next.js, TypeScript, Tailwind)
- [x] Design tokens and shared UI primitives
- [x] `TASKS.md`, `BLOCKERS.md`, `.env.example`
- [x] Database schema migrations (core + supporting tables)
- [x] RLS policy migrations
- [x] Seed script (packages, roles, dev fixtures)
- [ ] Run migrations against live Supabase (requires credentials)

## Phase 2 — Auth & RBAC
- [x] Supabase Auth (magic link / OTP)
- [x] Middleware route protection
- [x] Seven-role permission model
- [x] Staff invitation API
- [ ] Auth rate limiting (Supabase / edge)
- [ ] E2E auth flows (needs Supabase + Node)

## Phase 3 — Internal CRM
- [x] CRM shell (sidebar, header, search, notifications)
- [x] Dashboard (DB-driven metrics)
- [x] Leads (kanban + table + conversion)
- [x] Orders (8-stage lifecycle + workspace tabs)
- [x] Clients directory
- [x] Packages admin
- [x] Team management
- [x] Payments list
- [x] Production / QA queue
- [x] Reports shell
- [x] Settings shell

## Phase 4 — Client portal
- [x] Portal shell (mobile-first)
- [x] Dashboard + order tracker
- [x] Brief forms (brand shoot + configurable engine)
- [x] Deliverables gallery
- [x] Subscription + calendar shells

## Phase 5 — Public & payments
- [x] Public storefront
- [x] Checkout + Razorpay order creation
- [x] Webhook verification + idempotency
- [ ] Razorpay Subscriptions (test mode pending keys)

## Phase 6 — Operations
- [x] Notification outbox + in-app centre
- [x] Cron job routes (brief reminders, auto-approval, etc.)
- [x] File upload/download APIs (signed URLs)
- [ ] Resend / WhatsApp delivery (pending API keys)

## Phase 7 — QA & release
- [x] Vitest unit tests (business rules)
- [x] Playwright E2E skeleton
- [ ] Full E2E pass on CI (requires Node + running app)
- [ ] Production build verified locally
- [x] README, DEPLOYMENT, SECURITY

## Remaining v1.0 depth (in progress)
- [ ] Role-specific CRM dashboards (widgets per role)
- [ ] Full order workspace tab implementations
- [ ] Kanban drag-and-drop (dnd-kit) for leads/orders
- [ ] Package CRUD UI (super admin)
- [ ] Razorpay Subscriptions + monthly order generation
- [ ] Resend / WhatsApp outbox worker
- [ ] CSV import leads, export payments
- [ ] Global search results page
- [ ] Invoice PDF generation