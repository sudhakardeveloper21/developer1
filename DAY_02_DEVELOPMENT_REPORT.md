# Day 2 Development Report — 9 December 2026

## Executive summary

Day 2 started with an **audit** of production Supabase and the deployed app. Yesterday’s Tasks UI and APIs are in Git/Vercel, but **production database integration was incomplete**: `client_tasks` tables, service-role grants, and the demo client CRM profile were **not applied**. Day 2 code adds **CRM task workspace**, **staff update APIs**, **notifications on status change**, **permissions**, and a **single consolidated SQL script** for you to run in Supabase.

---

## Phase 1 — Database audit

### Inspected (Supabase MCP)

| Item | Status |
|------|--------|
| `public.client_tasks` | **Missing** |
| `next_client_task_number()` | **Missing** |
| `link_demo_portal_profile()` | **Missing** |
| `public.clients` rows | **0** |
| `public.users` rows | **1** (super admin only) |
| Demo Auth user `portal.demo@contentclub.in` | **Exists** (auth.users) |
| Applied migrations (MCP list) | **Empty** (use SQL Editor history) |
| Storage `private-uploads` | Present (from prior setup) |

### Pending SQL (execution order)

1. `supabase/sql/DAY02_APPLY_PENDING.sql` — **consolidated** (grants + users_read_self + client_tasks + demo profile + RPC)
2. Legacy references: `DEMO_PORTAL_FIX.sql`, `20251208180000_client_tasks.sql`, `07_grants_service_role.sql`, `08_link_demo_portal_profile.sql` — superseded by DAY02 file for one-shot apply

### Migration approval

**Approved by you:** run `DAY02_APPLY_PENDING.sql` manually in Supabase SQL Editor.

**MCP note:** `execute_sql` returns `read-only transaction` for INSERT/DDL — cannot apply from agent MCP.

### After you run SQL — verify

```sql
SELECT to_regclass('public.client_tasks');
SELECT id, email, role, is_active FROM public.users WHERE email = 'portal.demo@contentclub.in';
SELECT count(*) FROM public.clients;
SELECT public.next_client_task_number();
```

---

## Phase 2 — Client login

| Check | Before SQL | After SQL (expected) |
|-------|------------|----------------------|
| Auth user | OK | OK |
| public.users client profile | Missing | Active `client` |
| clients row | Missing | Demo Bakery Co. |
| Redirect | profile_missing | `/portal` or `/portal/tasks` |
| OTP / password / SMTP | Unchanged | Unchanged |

**Demo credentials:** `portal.demo@contentclub.in` / `ContentClubDemo2025!`

---

## Phases 3–5 — Services, Add Task, Tasks UI

| Area | Status |
|------|--------|
| Checkout / demo payments | Existing `PAYMENT_MODE=demo` — **not re-tested** (no client profile before SQL) |
| Add Task modal | Implemented; **blocked** until `client_tasks` + RPC exist |
| Task cards / 8-stage tracker | Implemented in code; syncs from `client_tasks.status` / order stage |
| Attachments | API supports PDF, Office, images, video; upload progress UI **partial** (Day 2 backlog) |
| Package association | `package_id` saved on create (Day 2) |

---

## Phase 6–8 — CRM tasks, RBAC, sync

### Completed today (code)

- **`/crm/tasks/[taskId]`** — staff workspace with progress tracker, status/priority/due date, producer label, client vs internal comments
- **`PATCH /api/crm/tasks/[taskId]`** — staff updates with permission check
- **`task-workflow.ts`** — activity rows (`previous_status` / `new_status`), client **notifications** on status change, `revalidatePath` for portal + CRM
- **`tasks.manage` / `tasks.view`** permissions for studio manager, account manager, producer (view), QA (view)
- CRM list links fixed to **`/crm/tasks/:id`** (was incorrectly pointing to portal)

### Pending (requires DB + testing)

- End-to-end: client creates task → appears in CRM → staff updates status → client sees tracker + notification
- Realtime subscriptions (using revalidation today; Realtime optional enhancement)
- Full role matrix for reject/cancel/on-hold statuses (enum not extended yet)

---

## Phases 9–17 — Portal modules, demo data, QA

**Not started** (per instruction to complete Phases 1–8 first):

- `/portal/services`, `/portal/payments`, `/portal/contracts`, `/portal/profile`, full nav sidebar
- Notification bell UI
- Demo seed tasks (6 stages) — **await approval** after DB apply
- Full E2E QA checklist

---

## Phase 18 — Build & deploy

| Step | Status |
|------|--------|
| TypeScript / build | Run locally after Node path fix; deploy **after** you confirm SQL + tests |
| Production URL | https://content-club-crm-ef2f.vercel.app |
| GitHub main | Day 2 commits pending push (this report + CRM workspace) |

---

## Blockers

1. **Run `supabase/sql/DAY02_APPLY_PENDING.sql`** in [Supabase SQL Editor](https://supabase.com/dashboard/project/frkldkhdfrrbimqkbqja/sql/new) — **you confirmed you will do this**
2. Re-test demo login and Add Task immediately after SQL
3. Optional: second isolated client account for RLS QA (Phase 17)

---

## Manager-ready summary

**Done today:** Production DB audit; consolidated migration script; CRM task detail + staff update API; permissions; client notifications on status change; package_id on task create; clearer Day 2 documentation.

**Tested:** Limited — production DB blocked most flows.

**Pending:** You apply DAY02 SQL → smoke-test login + Add Task + CRM update → continue portal pages (services, payments, contracts, profile) and demo seed data.