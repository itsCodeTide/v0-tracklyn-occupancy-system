-- Customer identities are owned by Supabase Auth. Keep only a minimal audit trail.
create table public.customer_auth_events (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('SIGN_UP','SIGN_IN','SIGN_OUT','PROFILE_SYNC')),
  auth_provider text not null default 'email' check (char_length(auth_provider) <= 80),
  created_at timestamptz not null default now()
);
create index customer_auth_events_user_idx on public.customer_auth_events(user_id,created_at desc);
create index customer_auth_events_recent_idx on public.customer_auth_events(created_at desc);
alter table public.customer_auth_events enable row level security;
revoke all on public.customer_auth_events from anon,authenticated;
grant all on public.customer_auth_events to service_role;
