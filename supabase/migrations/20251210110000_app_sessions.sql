-- Server-side app sessions (refresh tokens); browser holds only signed session id (cc_session).

create table if not exists public.app_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  refresh_token text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists app_sessions_user_id_idx on public.app_sessions (user_id);
create index if not exists app_sessions_expires_at_idx on public.app_sessions (expires_at);

alter table public.app_sessions enable row level security;

-- No policies: only service_role (bypasses RLS) may access this table.