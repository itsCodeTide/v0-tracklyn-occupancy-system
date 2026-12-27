-- Firebase remains the customer identity provider; only verified profile and
-- authentication activity metadata is mirrored here. Passwords and tokens are never stored.
create table public.firebase_user_accounts (
  firebase_uid text primary key check(char_length(firebase_uid) between 1 and 128),
  email text not null check(char_length(email) between 3 and 320),
  email_verified boolean not null default false,
  full_name text not null default '' check(char_length(full_name)<=120),
  photo_url text check(photo_url is null or char_length(photo_url)<=2048),
  phone text check(phone is null or char_length(phone)<=32),
  auth_provider text not null default 'unknown' check(char_length(auth_provider)<=80),
  profile_data jsonb not null default '{}'::jsonb check(jsonb_typeof(profile_data)='object'),
  account_status text not null default 'ACTIVE' check(account_status in ('ACTIVE','SUSPENDED','DELETED')),
  firebase_created_at timestamptz,
  last_sign_in_at timestamptz,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index firebase_user_accounts_email_idx on public.firebase_user_accounts(lower(email));
create index firebase_user_accounts_created_idx on public.firebase_user_accounts(created_at desc);
create trigger firebase_user_accounts_updated_at before update on public.firebase_user_accounts for each row execute function public.set_updated_at();

create table public.firebase_auth_events (
  id uuid primary key default extensions.gen_random_uuid(),
  event_id uuid not null unique,
  firebase_uid text not null references public.firebase_user_accounts(firebase_uid) on delete cascade,
  event_type text not null check(event_type in ('SIGN_UP','SIGN_IN','SIGN_OUT')),
  auth_provider text not null default 'unknown' check(char_length(auth_provider)<=80),
  created_at timestamptz not null default now()
);
create index firebase_auth_events_user_idx on public.firebase_auth_events(firebase_uid,created_at desc);
create index firebase_auth_events_recent_idx on public.firebase_auth_events(created_at desc);
alter table public.firebase_user_accounts enable row level security;
alter table public.firebase_auth_events enable row level security;
revoke all on public.firebase_user_accounts,public.firebase_auth_events from anon,authenticated;
grant all on public.firebase_user_accounts,public.firebase_auth_events to service_role;
comment on table public.firebase_user_accounts is 'Verified Firebase customer identity and profile metadata; never stores passwords or auth tokens.';
comment on table public.firebase_auth_events is 'Minimal customer sign-up, sign-in, and sign-out audit trail.';
