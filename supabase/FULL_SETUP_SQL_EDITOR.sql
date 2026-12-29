-- =============================================================================
-- TRACKLYN v3 — COMPLETE ALL-IN-ONE SUPABASE SQL EDITOR SETUP
-- =============================================================================
-- Run THIS SINGLE FILE FIRST in Supabase Dashboard -> SQL Editor -> New Query.
-- It combines ALL 9 migrations in exact order and is safe to re-run (idempotent).
--
-- AFTER running this file:
--   1. Sign up once via Email/Password or Google OAuth (or add user in Auth -> Users).
--   2. Promote your admin account in SQL Editor:
--      UPDATE public.profiles SET role = 'SUPER_ADMIN', account_status = 'ACTIVE'
--      WHERE lower(email) = lower('YOUR_EMAIL');
--   3. Run supabase/seed.sql in SQL Editor to add sample live listings.
-- =============================================================================

-- =============================================================================
-- SOURCE: 20261225000100_core_data_and_bookings.sql
-- =============================================================================

-- Tracklyn core storage. Apply with Supabase migrations, never from a browser client.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (phone is null or char_length(phone) <= 32),
  avatar_path text check (avatar_path is null or char_length(avatar_path) <= 512),
  city text check (city is null or char_length(city) <= 120),
  bio text check (bio is null or char_length(bio) <= 1000),
  role text not null default 'CUSTOMER'
    check (role in ('CUSTOMER','VENUE_OWNER','VENUE_STAFF','SUPER_ADMIN')),
  account_status text not null default 'ACTIVE'
    check (account_status in ('ACTIVE','SUSPENDED','DELETED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  locale text not null default 'en-IN',
  timezone text not null default 'Asia/Kolkata',
  email_booking_updates boolean not null default true,
  email_marketing boolean not null default false,
  sms_booking_updates boolean not null default false,
  favorite_games text[] not null default '{}',
  preferred_platform text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'ACTIVE' check (status in ('ACTIVE','SUSPENDED','ARCHIVED')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('OWNER','ADMIN','MANAGER','STAFF')),
  status text not null default 'ACTIVE' check (status in ('INVITED','ACTIVE','SUSPENDED')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id,user_id)
);
create index if not exists organization_members_user_idx on public.organization_members(user_id,status);

create table if not exists public.venues (
  id uuid primary key default extensions.gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null check (char_length(name) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (char_length(description) <= 10000),
  address_line text not null default '' check (char_length(address_line) <= 300),
  city text not null default '' check (char_length(city) <= 120),
  state text not null default '' check (char_length(state) <= 120),
  postal_code text not null default '' check (char_length(postal_code) <= 24),
  country_code text not null default 'IN' check (country_code ~ '^[A-Z]{2}$'),
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  timezone text not null default 'Asia/Kolkata',
  contact_email text,
  contact_phone text,
  status text not null default 'DRAFT'
    check (status in ('DRAFT','PENDING_APPROVAL','PUBLISHED','SUSPENDED','ARCHIVED')),
  approval_status text not null default 'PENDING'
    check (approval_status in ('PENDING','APPROVED','REJECTED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists venues_org_idx on public.venues(organization_id,status);
create index if not exists venues_city_idx on public.venues(city) where status='PUBLISHED' and approval_status='APPROVED';

create table if not exists public.venue_images (
  id uuid primary key default extensions.gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  storage_path text not null check (char_length(storage_path) <= 512),
  alt_text text not null default '' check (char_length(alt_text) <= 250),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  unique (venue_id,storage_path)
);
create table if not exists public.venue_facilities (
  venue_id uuid not null references public.venues(id) on delete cascade,
  facility text not null check (char_length(facility) between 1 and 80),
  primary key (venue_id,facility)
);
create table if not exists public.venue_operating_hours (
  venue_id uuid not null references public.venues(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time,
  closes_at time,
  is_closed boolean not null default false,
  primary key (venue_id,weekday),
  check ((is_closed and opens_at is null and closes_at is null) or
         (not is_closed and opens_at is not null and closes_at is not null and opens_at < closes_at))
);

create table if not exists public.gaming_stations (
  id uuid primary key default extensions.gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  station_code text not null check (char_length(station_code) between 1 and 40),
  category text not null check (category in ('PC','PLAYSTATION','XBOX','VR','RACING_SIMULATOR','PRIVATE_ROOM','GENERAL')),
  description text not null default '' check (char_length(description) <= 2000),
  hardware_specs jsonb not null default '{}'::jsonb check (jsonb_typeof(hardware_specs)='object'),
  hourly_rate_minor bigint not null check (hourly_rate_minor between 0 and 100000000),
  currency char(3) not null default 'INR' check (currency='INR'),
  min_duration_minutes integer not null default 60 check (min_duration_minutes between 30 and 480 and min_duration_minutes % 30=0),
  max_duration_minutes integer not null default 480 check (max_duration_minutes between 30 and 720 and max_duration_minutes % 30=0),
  status text not null default 'AVAILABLE' check (status in ('AVAILABLE','MAINTENANCE','DISABLED')),
  maintenance_notes text check (maintenance_notes is null or char_length(maintenance_notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (venue_id,station_code),
  check (min_duration_minutes <= max_duration_minutes)
);
create index if not exists gaming_stations_venue_idx on public.gaming_stations(venue_id,status,category);

create table if not exists public.bookings (
  id uuid primary key default extensions.gen_random_uuid(),
  reference text not null unique default ('TRK-' || upper(substr(replace(extensions.gen_random_uuid()::text,'-',''),1,12))),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  venue_id uuid not null references public.venues(id) on delete restrict,
  station_id uuid not null references public.gaming_stations(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'PENDING_PAYMENT'
    check (status in ('PENDING_PAYMENT','CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED','EXPIRED','NO_SHOW','REFUND_PENDING','REFUNDED')),
  payment_status text not null default 'PENDING'
    check (payment_status in ('PENDING','PAID','FAILED','REFUND_PENDING','REFUNDED')),
  currency char(3) not null default 'INR' check (currency='INR'),
  hourly_rate_snapshot_minor bigint not null check (hourly_rate_snapshot_minor >= 0),
  total_amount_minor bigint not null check (total_amount_minor >= 0),
  hold_expires_at timestamptz,
  idempotency_key text not null check (idempotency_key ~ '^[A-Za-z0-9_-]{8,128}$'),
  customer_name_snapshot text not null check (char_length(customer_name_snapshot) <= 120),
  customer_email_snapshot text not null check (char_length(customer_email_snapshot) <= 320),
  cancellation_reason text check (cancellation_reason is null or char_length(cancellation_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at < ends_at),
  unique (customer_id,idempotency_key),
  constraint bookings_station_no_overlap exclude using gist
    (station_id with =, tstzrange(starts_at,ends_at,'[)') with &&)
    where (status in ('PENDING_PAYMENT','CONFIRMED','CHECKED_IN'))
);
create index if not exists bookings_customer_idx on public.bookings(customer_id,created_at desc);
create index if not exists bookings_venue_start_idx on public.bookings(venue_id,starts_at);
create index if not exists bookings_expiring_idx on public.bookings(hold_expires_at) where status='PENDING_PAYMENT';

create table if not exists public.booking_status_history (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists booking_history_idx on public.booking_status_history(booking_id,created_at);

create table if not exists public.payments (
  id uuid primary key default extensions.gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  provider text not null check (provider in ('RAZORPAY')),
  provider_order_id text not null unique,
  provider_payment_id text unique,
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null default 'INR' check (currency='INR'),
  status text not null check (status in ('CREATED','AUTHORIZED','CAPTURED','FAILED','REFUND_PENDING','PARTIALLY_REFUNDED','REFUNDED')),
  captured_at timestamptz,
  failure_code text check (failure_code is null or char_length(failure_code) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_customer_idx on public.payments(customer_id,created_at desc);
create index if not exists payments_booking_idx on public.payments(booking_id);

create table if not exists public.payment_webhook_events (
  id uuid primary key default extensions.gen_random_uuid(),
  provider text not null check (provider='RAZORPAY'),
  provider_event_id text not null,
  event_type text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider,provider_event_id)
);
create table if not exists public.refunds (
  id uuid primary key default extensions.gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  provider_refund_id text unique,
  status text not null default 'PENDING' check (status in ('PENDING','PROCESSED','FAILED')),
  reason text not null check (char_length(reason) between 1 and 500),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table if not exists public.gaming_sessions (
  id uuid primary key default extensions.gen_random_uuid(),
  booking_id uuid unique references public.bookings(id) on delete restrict,
  venue_id uuid not null references public.venues(id) on delete restrict,
  station_id uuid not null references public.gaming_stations(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  started_at timestamptz not null,
  expected_end_at timestamptz not null,
  ended_at timestamptz,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','COMPLETED','CANCELLED')),
  pricing_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(pricing_snapshot)='object'),
  total_amount_minor bigint not null default 0 check (total_amount_minor >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (started_at < expected_end_at),
  check (ended_at is null or started_at <= ended_at)
);
create unique index if not exists one_active_session_per_station on public.gaming_sessions(station_id) where status='ACTIVE';
create index if not exists gaming_sessions_customer_idx on public.gaming_sessions(customer_id,started_at desc);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id,venue_id)
);
create table if not exists public.reviews (
  id uuid primary key default extensions.gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  venue_id uuid not null references public.venues(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 5000),
  owner_response text check (owner_response is null or char_length(owner_response) <= 5000),
  moderation_status text not null default 'PENDING' check (moderation_status in ('PENDING','PUBLISHED','HIDDEN')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reviews_published_idx on public.reviews(venue_id,created_at desc) where moderation_status='PUBLISHED';

create table if not exists public.notifications (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('BOOKING','PAYMENT','REFUND','SESSION','TOURNAMENT','EVENT','SYSTEM')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) <= 2000),
  related_booking_id uuid references public.bookings(id) on delete set null,
  read_at timestamptz,
  dedupe_key text,
  created_at timestamptz not null default now(),
  unique (user_id,dedupe_key)
);
create index if not exists notifications_user_idx on public.notifications(user_id,created_at desc);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  action text not null check (char_length(action) between 1 and 120),
  target_type text not null check (char_length(target_type) <= 80),
  target_id text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata)='object'),
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_org_idx on public.audit_logs(organization_id,created_at desc);

create or replace function public.set_updated_at() returns trigger language plpgsql
set search_path=pg_catalog,public as $$
begin new.updated_at:=now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','user_preferences','organizations','organization_members','venues','gaming_stations','bookings','payments','gaming_sessions','reviews'] loop
    execute format('drop trigger if exists set_updated_at on public.%I',t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t);
  end loop;
end $$;

create or replace function public.create_profile_for_auth_user() returns trigger language plpgsql
security definer set search_path=pg_catalog,public as $$
begin
  insert into public.profiles(id,email,full_name)
    values(new.id,coalesce(new.email,''),left(coalesce(new.raw_user_meta_data->>'full_name',''),120));
  insert into public.user_preferences(user_id) values(new.id);
  return new;
end $$;
revoke all on function public.create_profile_for_auth_user() from public,anon,authenticated;
drop trigger if exists on_auth_user_created_tracklyn on auth.users;
create trigger on_auth_user_created_tracklyn after insert on auth.users
  for each row execute function public.create_profile_for_auth_user();
-- Backfill Supabase Auth accounts that existed before this migration.
insert into public.profiles(id,email,full_name)
  select u.id,coalesce(u.email,''),left(coalesce(u.raw_user_meta_data->>'full_name',''),120) from auth.users u
  on conflict(id) do nothing;
insert into public.user_preferences(user_id)
  select p.id from public.profiles p on conflict(user_id) do nothing;

create or replace function public.is_org_member(p_org uuid,p_roles text[] default null) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
  select exists(select 1 from public.organization_members m
    join public.profiles p on p.id=m.user_id and p.account_status='ACTIVE'
    where m.organization_id=p_org and m.user_id=auth.uid() and m.status='ACTIVE'
      and (p_roles is null or m.role=any(p_roles)));
$$;

create or replace function public.create_organization(p_name text,p_slug text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and account_status='ACTIVE') then
    raise exception 'Active account required' using errcode='42501';
  end if;
  if char_length(trim(p_name)) not between 2 and 160 or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Invalid organization details' using errcode='22023';
  end if;
  insert into public.organizations(name,slug,created_by) values(trim(p_name),p_slug,auth.uid()) returning id into v_id;
  insert into public.organization_members(organization_id,user_id,role) values(v_id,auth.uid(),'OWNER');
  update public.profiles set role='VENUE_OWNER' where id=auth.uid() and role='CUSTOMER';
  return v_id;
end $$;

create or replace function public.create_booking_hold(p_station uuid,p_start timestamptz,p_end timestamptz,p_key text)
returns table(booking_id uuid,booking_reference text,amount_minor bigint,expires_at timestamptz)
language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  v_user uuid:=auth.uid(); s public.gaming_stations%rowtype; v public.venues%rowtype;
  n text; e text; local_start timestamp; local_end timestamp; minutes integer; total bigint; b public.bookings%rowtype;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not exists(select 1 from public.profiles where id=v_user and account_status='ACTIVE') then
    raise exception 'Active account required' using errcode='42501';
  end if;
  if p_start is null or p_end is null or p_start<=now() or p_end<=p_start or p_key is null
     or p_key !~ '^[A-Za-z0-9_-]{8,128}$' then
    raise exception 'Invalid booking request' using errcode='22023';
  end if;
  select * into b from public.bookings where customer_id=v_user and idempotency_key=p_key;
  if found then return query select b.id,b.reference,b.total_amount_minor,b.hold_expires_at; return; end if;
  select * into s from public.gaming_stations where id=p_station for update;
  if not found or s.status<>'AVAILABLE' then raise exception 'Station is unavailable' using errcode='P0002'; end if;
  select * into v from public.venues where id=s.venue_id and status='PUBLISHED' and approval_status='APPROVED';
  if not found then raise exception 'Venue is unavailable' using errcode='P0002'; end if;
  minutes:=floor(extract(epoch from (p_end-p_start))/60)::integer;
  if minutes%30<>0 or minutes<s.min_duration_minutes or minutes>s.max_duration_minutes then
    raise exception 'Duration is outside station limits' using errcode='22023';
  end if;
  local_start:=p_start at time zone v.timezone; local_end:=p_end at time zone v.timezone;
  if local_start::date<>local_end::date then raise exception 'Booking must end on its local start date' using errcode='22023'; end if;
  if not exists(select 1 from public.venue_operating_hours h where h.venue_id=v.id
    and h.weekday=extract(dow from local_start)::smallint and not h.is_closed
    and h.opens_at<=local_start::time and h.closes_at>=local_end::time) then
    raise exception 'Venue is closed at that time' using errcode='22023';
  end if;
  update public.bookings set status='EXPIRED',payment_status='FAILED',hold_expires_at=null
    where station_id=p_station and status='PENDING_PAYMENT' and hold_expires_at<=now();
  select full_name,email into n,e from public.profiles where id=v_user;
  if not found or e is null or e='' then raise exception 'Profile email is required' using errcode='23514'; end if;
  total:=ceil((s.hourly_rate_minor::numeric*minutes)/60)::bigint;
  insert into public.bookings(customer_id,venue_id,station_id,starts_at,ends_at,hourly_rate_snapshot_minor,
    total_amount_minor,hold_expires_at,idempotency_key,customer_name_snapshot,customer_email_snapshot)
  values(v_user,v.id,s.id,p_start,p_end,s.hourly_rate_minor,total,now()+interval '10 minutes',p_key,n,e)
  returning * into b;
  return query select b.id,b.reference,b.total_amount_minor,b.hold_expires_at;
exception when exclusion_violation then
  raise exception 'Station was just booked for an overlapping time' using errcode='23P01';
end $$;

create or replace function public.record_razorpay_order(p_booking uuid,p_order text,p_amount bigint)
returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare b public.bookings%rowtype; v_id uuid;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required' using errcode='42501'; end if;
  if p_order is null or p_order='' or p_amount is null or p_amount<0 then raise exception 'Invalid provider order' using errcode='22023'; end if;
  select * into b from public.bookings where id=p_booking for update;
  if not found or b.status<>'PENDING_PAYMENT' or b.hold_expires_at<=now() or b.total_amount_minor<>p_amount then
    raise exception 'Booking hold expired or order amount mismatch' using errcode='23514';
  end if;
  insert into public.payments(booking_id,customer_id,provider,provider_order_id,amount_minor,status)
    values(b.id,b.customer_id,'RAZORPAY',p_order,p_amount,'CREATED') returning id into v_id;
  return v_id;
end $$;

create or replace function public.record_verified_razorpay_payment(
  p_booking uuid,p_order text,p_payment text,p_amount bigint,p_event text,p_sha256 text
) returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare b public.bookings%rowtype; payment_id uuid; event_row uuid; p public.payments%rowtype;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required' using errcode='42501'; end if;
  if p_order is null or p_payment is null or p_event is null or p_amount is null or p_amount<0
     or p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid verified payment details' using errcode='22023';
  end if;
  insert into public.payment_webhook_events(provider,provider_event_id,event_type,payload_sha256)
    values('RAZORPAY',p_event,'payment.captured',p_sha256)
    on conflict(provider,provider_event_id) do nothing returning id into event_row;
  if event_row is null then select id into payment_id from public.payments where provider_payment_id=p_payment; return payment_id; end if;
  select * into b from public.bookings where id=p_booking for update;
  if not found or b.status<>'PENDING_PAYMENT' or b.hold_expires_at<=now() or b.total_amount_minor<>p_amount then
    raise exception 'Booking hold expired or payment amount mismatch' using errcode='23514';
  end if;
  select * into p from public.payments where booking_id=b.id and provider_order_id=p_order for update;
  if not found or p.amount_minor<>p_amount or p.status not in ('CREATED','AUTHORIZED') then
    raise exception 'Provider order does not match this booking' using errcode='23514';
  end if;
  update public.payments set provider_payment_id=p_payment,status='CAPTURED',captured_at=now()
    where id=p.id returning id into payment_id;
  update public.bookings set status='CONFIRMED',payment_status='PAID',hold_expires_at=null where id=b.id;
  update public.payment_webhook_events set processed_at=now() where id=event_row;
  return payment_id;
end $$;

create or replace function public.log_booking_status_change() returns trigger language plpgsql
security definer set search_path=pg_catalog,public as $$
begin
  if tg_op='INSERT' then
    insert into public.booking_status_history(booking_id,new_status,changed_by) values(new.id,new.status,auth.uid());
  elsif old.status is distinct from new.status then
    insert into public.booking_status_history(booking_id,old_status,new_status,changed_by)
      values(new.id,old.status,new.status,auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists bookings_status_history on public.bookings;
create trigger bookings_status_history after insert or update of status on public.bookings
  for each row execute function public.log_booking_status_change();

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.venues enable row level security;
alter table public.venue_images enable row level security;
alter table public.venue_facilities enable row level security;
alter table public.venue_operating_hours enable row level security;
alter table public.gaming_stations enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.refunds enable row level security;
alter table public.gaming_sessions enable row level security;
alter table public.favorites enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles for select to authenticated using(id=auth.uid());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated
  using(id=auth.uid() and account_status='ACTIVE') with check(id=auth.uid() and account_status='ACTIVE');
drop policy if exists preferences_self_select on public.user_preferences;
create policy preferences_self_select on public.user_preferences for select to authenticated using(user_id=auth.uid());
drop policy if exists preferences_self_update on public.user_preferences;
create policy preferences_self_update on public.user_preferences for update to authenticated
  using(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'))
  with check(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'));

drop policy if exists organizations_member_select on public.organizations;
create policy organizations_member_select on public.organizations for select to authenticated
  using(public.is_org_member(id));
drop policy if exists members_org_select on public.organization_members;
create policy members_org_select on public.organization_members for select to authenticated
  using(user_id=auth.uid() or public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER']));

drop policy if exists venues_visible_select on public.venues;
create policy venues_visible_select on public.venues for select to anon,authenticated
  using((status='PUBLISHED' and approval_status='APPROVED') or public.is_org_member(organization_id));
drop policy if exists venues_member_insert on public.venues;
create policy venues_member_insert on public.venues for insert to authenticated
  with check(public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER'])
    and status in ('DRAFT','PENDING_APPROVAL') and approval_status='PENDING');
drop policy if exists venues_manager_update on public.venues;
create policy venues_manager_update on public.venues for update to authenticated
  using(public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER']))
  with check(public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER']) and status<>'SUSPENDED');
drop policy if exists venue_images_visible on public.venue_images;
create policy venue_images_visible on public.venue_images for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
drop policy if exists venue_images_manage on public.venue_images;
create policy venue_images_manage on public.venue_images for all to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])));
drop policy if exists venue_facilities_visible on public.venue_facilities;
create policy venue_facilities_visible on public.venue_facilities for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
drop policy if exists venue_facilities_manage on public.venue_facilities;
create policy venue_facilities_manage on public.venue_facilities for all to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])));
drop policy if exists venue_hours_visible on public.venue_operating_hours;
create policy venue_hours_visible on public.venue_operating_hours for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
drop policy if exists venue_hours_manage on public.venue_operating_hours;
create policy venue_hours_manage on public.venue_operating_hours for all to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])));

drop policy if exists stations_visible_select on public.gaming_stations;
create policy stations_visible_select on public.gaming_stations for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
drop policy if exists stations_staff_insert on public.gaming_stations;
create policy stations_staff_insert on public.gaming_stations for insert to authenticated
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER','STAFF'])));
drop policy if exists stations_staff_update on public.gaming_stations;
create policy stations_staff_update on public.gaming_stations for update to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER','STAFF'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER','STAFF'])));

drop policy if exists bookings_customer_or_venue_select on public.bookings;
create policy bookings_customer_or_venue_select on public.bookings for select to authenticated
  using(customer_id=auth.uid() or exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id)));
drop policy if exists booking_history_authorized_select on public.booking_status_history;
create policy booking_history_authorized_select on public.booking_status_history for select to authenticated
  using(exists(select 1 from public.bookings b where b.id=booking_id and
    (b.customer_id=auth.uid() or exists(select 1 from public.venues v where v.id=b.venue_id and public.is_org_member(v.organization_id)))));
drop policy if exists payments_authorized_select on public.payments;
create policy payments_authorized_select on public.payments for select to authenticated
  using(customer_id=auth.uid() or exists(select 1 from public.bookings b join public.venues v on v.id=b.venue_id
    where b.id=booking_id and public.is_org_member(v.organization_id)));
drop policy if exists refunds_authorized_select on public.refunds;
create policy refunds_authorized_select on public.refunds for select to authenticated
  using(exists(select 1 from public.bookings b join public.venues v on v.id=b.venue_id
    where b.id=booking_id and (b.customer_id=auth.uid() or public.is_org_member(v.organization_id))));
drop policy if exists sessions_authorized_select on public.gaming_sessions;
create policy sessions_authorized_select on public.gaming_sessions for select to authenticated
  using(customer_id=auth.uid() or exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id)));

drop policy if exists favorites_manage_self on public.favorites;
create policy favorites_manage_self on public.favorites for all to authenticated
  using(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'))
  with check(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'));
drop policy if exists reviews_public_select on public.reviews;
create policy reviews_public_select on public.reviews for select to anon using(moderation_status='PUBLISHED');
drop policy if exists reviews_authorized_select on public.reviews;
create policy reviews_authorized_select on public.reviews for select to authenticated
  using(moderation_status='PUBLISHED' or customer_id=auth.uid() or
    exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id)));
drop policy if exists reviews_eligible_insert on public.reviews;
create policy reviews_eligible_insert on public.reviews for insert to authenticated
  with check(customer_id=auth.uid() and moderation_status='PENDING' and exists(
    select 1 from public.bookings b where b.id=booking_id and b.customer_id=auth.uid()
      and b.venue_id=public.reviews.venue_id and b.status='COMPLETED'));
drop policy if exists notifications_select_self on public.notifications;
create policy notifications_select_self on public.notifications for select to authenticated using(user_id=auth.uid());
drop policy if exists notifications_update_self on public.notifications;
create policy notifications_update_self on public.notifications for update to authenticated
  using(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'))
  with check(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'));

-- Revoke defaults first, then grant only the columns/actions the UI needs.
revoke all on table public.profiles,public.user_preferences,public.organizations,public.organization_members,
  public.venues,public.venue_images,public.venue_facilities,public.venue_operating_hours,public.gaming_stations,
  public.bookings,public.booking_status_history,public.payments,public.payment_webhook_events,public.refunds,
  public.gaming_sessions,public.favorites,public.reviews,public.notifications,public.audit_logs from anon,authenticated;
grant select on public.profiles,public.user_preferences,public.organizations,public.organization_members,
  public.venues,public.venue_images,public.venue_facilities,public.venue_operating_hours,public.gaming_stations,
  public.bookings,public.booking_status_history,public.payments,public.refunds,public.gaming_sessions,
  public.reviews,public.notifications to authenticated;
grant select on public.venues,public.venue_images,public.venue_facilities,public.venue_operating_hours,
  public.gaming_stations,public.reviews to anon;
grant update(full_name,phone,avatar_path,city,bio) on public.profiles to authenticated;
grant update(locale,timezone,email_booking_updates,email_marketing,sms_booking_updates,favorite_games,preferred_platform)
  on public.user_preferences to authenticated;
grant insert,delete on public.favorites to authenticated;
grant insert(booking_id,customer_id,venue_id,rating,body) on public.reviews to authenticated;
grant update(read_at) on public.notifications to authenticated;
grant insert(organization_id,name,slug,description,address_line,city,state,postal_code,country_code,
  latitude,longitude,timezone,contact_email,contact_phone,status) on public.venues to authenticated;
grant update(name,slug,description,address_line,city,state,postal_code,country_code,latitude,longitude,
  timezone,contact_email,contact_phone,status) on public.venues to authenticated;
grant insert,update,delete on public.venue_images,public.venue_facilities,public.venue_operating_hours to authenticated;
grant insert,update on public.gaming_stations to authenticated;

revoke all on function public.is_org_member(uuid,text[]) from public,anon;
grant execute on function public.is_org_member(uuid,text[]) to anon,authenticated;
-- Replaced with 3-arg server-only create_organization in v3 migration below.
revoke all on function public.create_booking_hold(uuid,timestamptz,timestamptz,text) from public,anon;
grant execute on function public.create_booking_hold(uuid,timestamptz,timestamptz,text) to authenticated;
revoke all on function public.record_razorpay_order(uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.record_razorpay_order(uuid,text,bigint) to service_role;
revoke all on function public.record_verified_razorpay_payment(uuid,text,text,bigint,text,text) from public,anon,authenticated;
grant execute on function public.record_verified_razorpay_payment(uuid,text,text,bigint,text,text) to service_role;
revoke all on function public.set_updated_at() from public,anon,authenticated;
revoke all on function public.log_booking_status_change() from public,anon,authenticated;

comment on table public.profiles is 'Supabase Auth-linked profile. Role/status are server-managed and not browser-writable.';
comment on table public.payments is 'Payment references and integer amounts only; never card PAN, CVV, bank credentials, or provider secrets.';
comment on table public.payment_webhook_events is 'Unique provider event IDs make payment webhook processing idempotent.';
comment on function public.create_booking_hold(uuid,timestamptz,timestamptz,text) is 'Creates a server-priced ten-minute hold; a GiST exclusion constraint rejects overlapping station bookings.';


-- =============================================================================
-- SOURCE: 20261226000100_admin_operations_and_outbox.sql
-- =============================================================================

-- Server-side admin seat management and reliable Kafka event delivery.
create table if not exists public.integration_outbox (
  id uuid primary key default extensions.gen_random_uuid(),
  event_type text not null check (char_length(event_type) between 1 and 120),
  entity_id text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object'),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  delivered_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists integration_outbox_pending_idx on public.integration_outbox(available_at,created_at)
  where delivered_at is null;
alter table public.integration_outbox enable row level security;
revoke all on table public.integration_outbox from anon,authenticated;

create or replace function public.admin_create_booking(
  p_customer_id uuid,
  p_station_id uuid,
  p_start timestamptz,
  p_end timestamptz
) returns table(booking_id uuid,booking_reference text,amount_minor bigint)
language plpgsql security definer set search_path=pg_catalog,public,extensions as $$
declare
  s public.gaming_stations%rowtype;
  v public.venues%rowtype;
  customer_row public.profiles%rowtype;
  local_start timestamp;
  local_end timestamp;
  minutes integer;
  total bigint;
  created_booking public.bookings%rowtype;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required' using errcode='42501'; end if;
  if p_customer_id is null or p_station_id is null or p_start is null or p_end is null
     or p_start<=now() or p_end<=p_start then
    raise exception 'Invalid admin booking request' using errcode='22023';
  end if;
  select * into customer_row from public.profiles where id=p_customer_id and account_status='ACTIVE';
  if not found then raise exception 'Active customer was not found' using errcode='P0002'; end if;
  select * into s from public.gaming_stations where id=p_station_id for update;
  if not found or s.status<>'AVAILABLE' then raise exception 'Seat is unavailable' using errcode='P0002'; end if;
  select * into v from public.venues where id=s.venue_id and status='PUBLISHED' and approval_status='APPROVED';
  if not found then raise exception 'Venue is not published and approved' using errcode='P0002'; end if;
  minutes:=floor(extract(epoch from (p_end-p_start))/60)::integer;
  if minutes%30<>0 or minutes<s.min_duration_minutes or minutes>s.max_duration_minutes then
    raise exception 'Duration is outside seat limits' using errcode='22023';
  end if;
  local_start:=p_start at time zone v.timezone;
  local_end:=p_end at time zone v.timezone;
  if local_start::date<>local_end::date then raise exception 'Booking must end on its local start date' using errcode='22023'; end if;
  if not exists(select 1 from public.venue_operating_hours h where h.venue_id=v.id
      and h.weekday=extract(dow from local_start)::smallint and not h.is_closed
      and h.opens_at<=local_start::time and h.closes_at>=local_end::time) then
    raise exception 'Venue is closed at that time' using errcode='22023';
  end if;
  total:=ceil((s.hourly_rate_minor::numeric*minutes)/60)::bigint;
  insert into public.bookings(customer_id,venue_id,station_id,starts_at,ends_at,status,payment_status,
    hourly_rate_snapshot_minor,total_amount_minor,idempotency_key,customer_name_snapshot,customer_email_snapshot)
  values(customer_row.id,v.id,s.id,p_start,p_end,'CONFIRMED','PENDING',s.hourly_rate_minor,total,
    'ADMIN_'||upper(replace(extensions.gen_random_uuid()::text,'-','')),
    customer_row.full_name,customer_row.email)
  returning * into created_booking;
  return query select created_booking.id,created_booking.reference,created_booking.total_amount_minor;
exception when exclusion_violation then
  raise exception 'Seat was just reserved for an overlapping time' using errcode='23P01';
end $$;
revoke all on function public.admin_create_booking(uuid,uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.admin_create_booking(uuid,uuid,timestamptz,timestamptz) to service_role;
comment on function public.admin_create_booking(uuid,uuid,timestamptz,timestamptz) is
  'Creates an audited, unpaid admin reservation after server authorization. It never marks a payment as captured.';


-- =============================================================================
-- SOURCE: 20261226000200_cafe_verification_and_reservations.sql
-- =============================================================================

-- Verified cafe directory and customer visit reservations. No demo cafe data is inserted.
create table if not exists public.cafes (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  owner_name text not null check (char_length(owner_name) between 2 and 120),
  owner_email text not null check (char_length(owner_email) between 3 and 320),
  contact_phone text check (contact_phone is null or char_length(contact_phone) <= 32),
  address_line text not null default '' check (char_length(address_line) <= 300),
  city text not null default '' check (char_length(city) <= 120),
  timezone text not null default 'Asia/Kolkata',
  description text not null default '' check (char_length(description) <= 5000),
  verification_status text not null default 'PENDING' check (verification_status in ('PENDING','VERIFIED','REJECTED','SUSPENDED')),
  status text not null default 'DRAFT' check (status in ('DRAFT','PUBLISHED','ARCHIVED')),
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cafes_public_idx on public.cafes(city,name) where status='PUBLISHED' and verification_status='VERIFIED';
drop trigger if exists cafes_updated_at on public.cafes;
create trigger cafes_updated_at before update on public.cafes for each row execute function public.set_updated_at();

create table if not exists public.cafe_menu_items (
  id uuid primary key default extensions.gen_random_uuid(),
  cafe_id uuid not null references public.cafes(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null default 'other' check (category in ('snacks','beverages','combos','meals','other')),
  price_minor bigint not null check (price_minor between 0 and 100000000),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cafe_menu_public_idx on public.cafe_menu_items(cafe_id,is_available,name);
drop trigger if exists cafe_menu_items_updated_at on public.cafe_menu_items;
create trigger cafe_menu_items_updated_at before update on public.cafe_menu_items for each row execute function public.set_updated_at();

create table if not exists public.cafe_reservations (
  id uuid primary key default extensions.gen_random_uuid(),
  reference text not null unique default ('CAF-' || upper(substr(replace(extensions.gen_random_uuid()::text,'-',''),1,12))),
  cafe_id uuid not null references public.cafes(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  starts_at timestamptz not null,
  party_size smallint not null check (party_size between 1 and 20),
  status text not null default 'REQUESTED' check (status in ('REQUESTED','CONFIRMED','CANCELLED','COMPLETED','NO_SHOW')),
  customer_name_snapshot text not null check (char_length(customer_name_snapshot) <= 120),
  customer_email_snapshot text not null check (char_length(customer_email_snapshot) <= 320),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at > created_at - interval '1 minute')
);
create index if not exists cafe_reservations_customer_idx on public.cafe_reservations(customer_id,starts_at desc);
create index if not exists cafe_reservations_cafe_idx on public.cafe_reservations(cafe_id,starts_at desc);
drop trigger if exists cafe_reservations_updated_at on public.cafe_reservations;
create trigger cafe_reservations_updated_at before update on public.cafe_reservations for each row execute function public.set_updated_at();

alter table public.cafes enable row level security;
alter table public.cafe_menu_items enable row level security;
alter table public.cafe_reservations enable row level security;
drop policy if exists cafes_verified_public on public.cafes;
create policy cafes_verified_public on public.cafes for select to anon,authenticated
  using(status='PUBLISHED' and verification_status='VERIFIED');
drop policy if exists cafe_menu_verified_public on public.cafe_menu_items;
create policy cafe_menu_verified_public on public.cafe_menu_items for select to anon,authenticated
  using(is_available and exists(select 1 from public.cafes c where c.id=cafe_id and c.status='PUBLISHED' and c.verification_status='VERIFIED'));
drop policy if exists cafe_reservations_customer_read on public.cafe_reservations;
create policy cafe_reservations_customer_read on public.cafe_reservations for select to authenticated
  using(customer_id=auth.uid());
revoke all on table public.cafes,public.cafe_menu_items,public.cafe_reservations from anon,authenticated;
grant select(id,name,slug,address_line,city,timezone,description,verification_status,status,created_at)
  on public.cafes to anon,authenticated;
grant select on public.cafe_menu_items to anon,authenticated;
grant select on public.cafe_reservations to authenticated;
comment on table public.cafes is 'Cafe identity contact data and verification status; public reads are limited to verified published cafes.';
comment on table public.cafe_reservations is 'Customer cafe visit reservations; public clients only read their own reservations.';


-- =============================================================================
-- SOURCE: 20261227000100_venue_image_storage.sql
-- =============================================================================

-- Publicly readable venue photos, uploaded only by the authenticated admin API.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values('venue-images', 'venue-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;


-- =============================================================================
-- SOURCE: 20261227000300_cafe_media_and_tournaments.sql
-- =============================================================================

-- Venue presentation, cafe photos, and real admin-managed tournaments.
alter table public.venues add column if not exists game_titles text[] not null default '{}';
alter table public.cafes add column if not exists image_path text;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('cafe-images','cafe-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create table if not exists public.tournaments (
  id uuid primary key default extensions.gen_random_uuid(),
  title text not null check(char_length(title) between 3 and 160),
  slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  game_type text not null check(char_length(game_type) between 2 and 80),
  description text not null default '' check(char_length(description)<=5000),
  rules text not null default '' check(char_length(rules)<=10000),
  location text not null default '' check(char_length(location)<=300),
  starts_at timestamptz not null,
  registration_deadline timestamptz not null,
  total_slots integer not null check(total_slots between 1 and 10000),
  entry_fee_minor bigint not null default 0 check(entry_fee_minor between 0 and 100000000),
  prize_pool_minor bigint not null default 0 check(prize_pool_minor between 0 and 100000000000),
  team_size smallint not null default 1 check(team_size between 1 and 100),
  image_url text,
  featured boolean not null default false,
  status text not null default 'DRAFT' check(status in ('DRAFT','PUBLISHED','CANCELLED','COMPLETED')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(registration_deadline<=starts_at)
);
create index if not exists tournaments_public_idx on public.tournaments(starts_at) where status='PUBLISHED';
drop trigger if exists tournaments_updated_at on public.tournaments;
create trigger tournaments_updated_at before update on public.tournaments for each row execute function public.set_updated_at();
alter table public.tournaments enable row level security;
drop policy if exists tournaments_public_read on public.tournaments;
create policy tournaments_public_read on public.tournaments for select to anon,authenticated using(status='PUBLISHED');
grant select on public.tournaments to anon,authenticated;
grant select(id,name,slug,address_line,city,timezone,description,verification_status,status,created_at,image_path)
  on public.cafes to anon,authenticated;


-- =============================================================================
-- SOURCE: 20261227000400_customer_supabase_data.sql
-- =============================================================================

-- Persist customer profile, preferences, bookings, and payment metadata in Supabase.
alter table public.user_preferences
  add column if not exists app_settings jsonb not null default '{}'::jsonb
    check (jsonb_typeof(app_settings) = 'object');
grant update(app_settings) on public.user_preferences to authenticated;
alter table public.profiles
  add column if not exists gamer_tag text not null default '' check (char_length(gamer_tag) <= 80),
  add column if not exists membership_tier text not null default 'Free' check (membership_tier in ('Free','Pro'));
grant update(gamer_tag) on public.profiles to authenticated;

create table if not exists public.app_bookings (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 200),
  item_type text not null check (item_type in ('gamingzone','tournament','event','cafe')),
  title text not null check (char_length(title) between 1 and 200),
  image text not null default '',
  location text,
  booking_date date not null,
  booking_time text not null default 'Flexible',
  selected_seats jsonb not null default '[]'::jsonb check (jsonb_typeof(selected_seats) = 'array'),
  quantity integer not null default 1 check (quantity between 1 and 100),
  total_price_minor bigint not null check (total_price_minor >= 0),
  booking_status text not null default 'pending' check (booking_status in ('pending','confirmed','cancelled','completed')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  payment_method text,
  transaction_ref text,
  provider_order_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists app_bookings_user_created_idx on public.app_bookings(user_id,created_at desc);
create index if not exists app_bookings_item_slot_idx on public.app_bookings(item_type,item_id,booking_date,booking_time)
  where booking_status in ('pending','confirmed');
drop trigger if exists app_bookings_updated_at on public.app_bookings;
create trigger app_bookings_updated_at before update on public.app_bookings
  for each row execute function public.set_updated_at();
alter table public.app_bookings enable row level security;
drop policy if exists app_bookings_owner_read on public.app_bookings;
create policy app_bookings_owner_read on public.app_bookings for select to authenticated using(user_id=auth.uid());
drop policy if exists app_bookings_owner_insert on public.app_bookings;
create policy app_bookings_owner_insert on public.app_bookings for insert to authenticated with check(user_id=auth.uid());
drop policy if exists app_bookings_owner_update on public.app_bookings;
create policy app_bookings_owner_update on public.app_bookings for update to authenticated
  using(user_id=auth.uid()) with check(user_id=auth.uid());
revoke all on public.app_bookings from anon,authenticated;
grant select,insert,update on public.app_bookings to authenticated;

create table if not exists public.app_payments (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid not null references public.app_bookings(id) on delete cascade,
  amount_minor bigint not null check (amount_minor >= 0),
  payment_method text not null,
  payment_status text not null check (payment_status in ('pending','success','failed','refunded')),
  transaction_ref text,
  provider_order_id text,
  provider_name text not null check (provider_name in ('razorpay','demo')),
  created_at timestamptz not null default now()
);
create index if not exists app_payments_user_created_idx on public.app_payments(user_id,created_at desc);
alter table public.app_payments enable row level security;
drop policy if exists app_payments_owner_read on public.app_payments;
create policy app_payments_owner_read on public.app_payments for select to authenticated using(user_id=auth.uid());
drop policy if exists app_payments_owner_insert on public.app_payments;
create policy app_payments_owner_insert on public.app_payments for insert to authenticated
  with check(user_id=auth.uid() and exists(select 1 from public.app_bookings b where b.id=booking_id and b.user_id=auth.uid()));
revoke all on public.app_payments from anon,authenticated;
grant select,insert on public.app_payments to authenticated;


-- =============================================================================
-- SOURCE: 20261227000500_shared_seat_bookings.sql
-- =============================================================================

-- Atomic customer seat holds shared across every signed-in and anonymous client.
create table if not exists public.app_booking_seats (
  item_type text not null check(item_type in ('gamingzone','tournament','event','cafe')),
  item_id text not null check(char_length(item_id) between 1 and 200),
  booking_date date not null,
  booking_time text not null,
  seat_id text not null check(char_length(seat_id) between 1 and 40),
  booking_id uuid not null references public.app_bookings(id) on delete cascade,
  status text not null check(status in ('HELD','BOOKED')),
  hold_expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key(item_type,item_id,booking_date,booking_time,seat_id),
  unique(booking_id,seat_id),
  check((status='HELD' and hold_expires_at is not null) or (status='BOOKED' and hold_expires_at is null))
);
create index if not exists app_booking_seats_booking_idx on public.app_booking_seats(booking_id);
alter table public.app_booking_seats enable row level security;
drop policy if exists app_booking_seats_public_read on public.app_booking_seats;
create policy app_booking_seats_public_read on public.app_booking_seats for select to anon,authenticated using(true);
revoke all on public.app_booking_seats from anon,authenticated;
grant select(item_type,item_id,booking_date,booking_time,seat_id,status,hold_expires_at,created_at)
  on public.app_booking_seats to anon,authenticated;

create or replace view public.app_active_booking_seats with(security_invoker=true) as
  select item_type,item_id,booking_date,booking_time,seat_id,status,hold_expires_at
  from public.app_booking_seats where status='BOOKED' or hold_expires_at>now();
grant select on public.app_active_booking_seats to anon,authenticated;

create or replace function public.sync_app_booking_seats() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare expected_count integer; actual_count integer; reservation_status text; expiry timestamptz;
begin
  if new.booking_status='pending' and new.payment_status='pending' then
    reservation_status:='HELD'; expiry:=now()+interval '10 minutes';
  elsif new.booking_status in ('confirmed','completed') and new.payment_status='paid' then
    reservation_status:='BOOKED'; expiry:=null;
  else
    delete from public.app_booking_seats where booking_id=new.id;
    return new;
  end if;
  expected_count:=jsonb_array_length(coalesce(new.selected_seats,'[]'::jsonb));
  if exists(select 1 from jsonb_array_elements(coalesce(new.selected_seats,'[]'::jsonb)) seats(value)
      group by value->>'id' having count(*)>1)
     or exists(select 1 from jsonb_array_elements(coalesce(new.selected_seats,'[]'::jsonb)) seats(value)
      where nullif(value->>'id','') is null) then
    raise exception 'Selected seats are invalid.' using errcode='22023';
  end if;
  if expected_count=0 then
    delete from public.app_booking_seats where booking_id=new.id;
    return new;
  end if;

  delete from public.app_booking_seats where item_type=new.item_type and item_id=new.item_id
    and booking_date=new.booking_date and booking_time=new.booking_time
    and status='HELD' and hold_expires_at<=now();
  insert into public.app_booking_seats as existing(item_type,item_id,booking_date,booking_time,seat_id,booking_id,status,hold_expires_at)
    select new.item_type,new.item_id,new.booking_date,new.booking_time,value->>'id',new.id,reservation_status,expiry
    from jsonb_array_elements(coalesce(new.selected_seats,'[]'::jsonb)) seats(value)
    on conflict(item_type,item_id,booking_date,booking_time,seat_id) do update
      set status=excluded.status,hold_expires_at=excluded.hold_expires_at
      where existing.booking_id=excluded.booking_id;
  select count(*) into actual_count from public.app_booking_seats where booking_id=new.id;
  if actual_count<>expected_count then
    raise exception 'One or more selected seats were just reserved by another customer.' using errcode='23505';
  end if;
  return new;
end $$;
revoke all on function public.sync_app_booking_seats() from public,anon,authenticated;
drop trigger if exists app_bookings_sync_seats on public.app_bookings;
create trigger app_bookings_sync_seats after insert or update of booking_status,payment_status,selected_seats,item_type,item_id,booking_date,booking_time
  on public.app_bookings for each row execute function public.sync_app_booking_seats();

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(
    select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='app_booking_seats'
  ) then
    alter publication supabase_realtime add table public.app_booking_seats;
  end if;
end $$;

comment on table public.app_booking_seats is 'Unique seat key per item, date, and time. Pending bookings hold seats for ten minutes.';


-- =============================================================================
-- SOURCE: 20261227000600_secure_customer_payment_writes.sql
-- =============================================================================

-- Browser clients can create pending holds and cancel their own bookings only.
revoke update on public.app_bookings from authenticated;
grant update(booking_status) on public.app_bookings to authenticated;
drop policy if exists app_bookings_owner_insert on public.app_bookings;
create policy app_bookings_owner_insert on public.app_bookings for insert to authenticated
  with check(user_id=auth.uid() and booking_status='pending' and payment_status='pending');

create or replace function public.guard_customer_booking_update() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
begin
  if auth.role()='service_role' then return new; end if;
  if auth.uid() is null or old.user_id<>auth.uid() or new.user_id<>old.user_id then
    raise exception 'Booking owner required.' using errcode='42501';
  end if;
  if old.booking_status not in ('pending','confirmed') or new.booking_status<>'cancelled'
     or new.payment_status is distinct from old.payment_status
     or new.payment_method is distinct from old.payment_method
     or new.transaction_ref is distinct from old.transaction_ref
     or new.provider_order_id is distinct from old.provider_order_id
     or new.item_type is distinct from old.item_type or new.item_id is distinct from old.item_id
     or new.booking_date is distinct from old.booking_date or new.booking_time is distinct from old.booking_time
     or new.selected_seats is distinct from old.selected_seats or new.quantity is distinct from old.quantity
     or new.total_price_minor is distinct from old.total_price_minor or new.title is distinct from old.title
     or new.image is distinct from old.image or new.location is distinct from old.location then
    raise exception 'Customers may only cancel their own active booking.' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function public.guard_customer_booking_update() from public,anon,authenticated;
drop trigger if exists app_bookings_guard_customer_update on public.app_bookings;
create trigger app_bookings_guard_customer_update before update on public.app_bookings
  for each row execute function public.guard_customer_booking_update();

revoke insert,update,delete on public.app_payments from anon,authenticated;
grant select on public.app_payments to authenticated;
create unique index if not exists app_payments_provider_order_unique
  on public.app_payments(provider_order_id) where provider_order_id is not null;
create unique index if not exists app_payments_transaction_unique
  on public.app_payments(transaction_ref) where transaction_ref is not null;

create or replace function public.confirm_app_booking_payment(
  p_booking_id uuid,
  p_user_id uuid,
  p_provider text,
  p_payment_method text,
  p_transaction_ref text,
  p_provider_order_id text,
  p_amount_minor bigint
) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare b public.app_bookings%rowtype; payment_id uuid;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required.' using errcode='42501'; end if;
  if p_provider not in ('razorpay','demo') or p_payment_method not in ('gpay','upi','qr','phonepe','paytm','card','netbanking','wallet')
     or p_transaction_ref is null or char_length(p_transaction_ref) not between 1 and 200 then
    raise exception 'Payment details are invalid.' using errcode='22023';
  end if;
  select * into b from public.app_bookings where id=p_booking_id and user_id=p_user_id for update;
  if not found then raise exception 'Booking was not found.' using errcode='P0002'; end if;
  if b.payment_status='paid' then
    select id into payment_id from public.app_payments where booking_id=b.id and transaction_ref=p_transaction_ref;
    if payment_id is not null then return payment_id; end if;
    raise exception 'Booking has already been paid.' using errcode='23505';
  end if;
  if b.booking_status<>'pending' or b.payment_status<>'pending' then
    raise exception 'Booking is no longer awaiting payment.' using errcode='23514';
  end if;
  if b.total_price_minor<>p_amount_minor then raise exception 'Payment amount does not match the booking.' using errcode='23514'; end if;
  if p_provider='razorpay' and (p_provider_order_id is null or b.provider_order_id is distinct from p_provider_order_id) then
    raise exception 'Razorpay order does not match the booking.' using errcode='23514';
  end if;
  update public.app_bookings set booking_status='confirmed',payment_status='paid',payment_method=p_payment_method,
    transaction_ref=p_transaction_ref,provider_order_id=coalesce(p_provider_order_id,provider_order_id)
    where id=b.id;
  insert into public.app_payments(user_id,booking_id,amount_minor,payment_method,payment_status,transaction_ref,provider_order_id,provider_name)
    values(b.user_id,b.id,b.total_price_minor,p_payment_method,'success',p_transaction_ref,p_provider_order_id,p_provider)
    returning id into payment_id;
  return payment_id;
end $$;
revoke all on function public.confirm_app_booking_payment(uuid,uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.confirm_app_booking_payment(uuid,uuid,text,text,text,text,bigint) to service_role;


-- =============================================================================
-- SOURCE: 20261228000100_tracklyn_v3_platform.sql
-- =============================================================================

-- Tracklyn v3 Production Platform Migration
-- Extends existing migrations (20261225000100 - 20261227000600) non-destructively.
-- Apply via Supabase CLI: npx supabase db push

-- =============================================================================
-- 1. ROLES, PERMISSIONS & GOOGLE OAUTH PROFILE SYNC (RBAC)
-- =============================================================================

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('CUSTOMER','VENUE_STAFF','VENUE_OWNER','VENUE_ADMIN','PLATFORM_ADMIN','SUPER_ADMIN'));

-- Columns required to persist full Supabase Auth & Google OAuth user details
alter table public.profiles
  add column if not exists gamer_tag text not null default '' check (char_length(gamer_tag) <= 80),
  add column if not exists membership_tier text not null default 'Free' check (membership_tier in ('Free','Pro')),
  add column if not exists auth_provider text not null default 'email' check (char_length(auth_provider) <= 40),
  add column if not exists google_id text check (google_id is null or char_length(google_id) <= 128),
  add column if not exists email_verified_at timestamptz,
  add column if not exists last_sign_in_at timestamptz;

create index if not exists profiles_email_lower_idx on public.profiles (lower(email));
create index if not exists profiles_google_id_idx on public.profiles (google_id) where google_id is not null;

-- Automatic profile + preferences sync for Email/Password AND Google OAuth users.
-- SECURITY: Always assigns role='CUSTOMER' on insert and NEVER overwrites role or account_status on update.
create or replace function public.create_profile_for_auth_user() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  v_provider text;
  v_full_name text;
  v_avatar text;
  v_google_id text;
  v_email text;
begin
  v_email := coalesce(new.email, new.raw_user_meta_data->>'email', '');
  v_provider := coalesce(
    nullif(new.raw_app_meta_data->>'provider', ''),
    'email'
  );
  v_full_name := left(coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(trim(concat_ws(' ', new.raw_user_meta_data->>'given_name', new.raw_user_meta_data->>'family_name')), ''),
    nullif(split_part(v_email, '@', 1), ''),
    'Gamer'
  ), 120);
  v_avatar := left(coalesce(
    nullif(trim(new.raw_user_meta_data->>'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data->>'picture'), ''),
    ''
  ), 512);
  v_google_id := case
    when v_provider = 'google' then left(coalesce(
      nullif(new.raw_user_meta_data->>'provider_id', ''),
      nullif(new.raw_user_meta_data->>'sub', ''),
      ''
    ), 128)
    else null
  end;

  insert into public.profiles (
    id, email, full_name, phone, avatar_path, auth_provider, google_id,
    email_verified_at, last_sign_in_at, role, account_status
  )
  values (
    new.id,
    v_email,
    v_full_name,
    nullif(left(coalesce(new.phone, new.raw_user_meta_data->>'phone', ''), 32), ''),
    nullif(v_avatar, ''),
    v_provider,
    nullif(v_google_id, ''),
    new.email_confirmed_at,
    new.last_sign_in_at,
    'CUSTOMER',
    'ACTIVE'
  )
  on conflict (id) do update set
    email = case when excluded.email <> '' then excluded.email else public.profiles.email end,
    full_name = case
      when public.profiles.full_name = '' or public.profiles.full_name = 'Gamer' then excluded.full_name
      else public.profiles.full_name
    end,
    avatar_path = coalesce(nullif(public.profiles.avatar_path, ''), excluded.avatar_path),
    auth_provider = coalesce(nullif(excluded.auth_provider, ''), public.profiles.auth_provider),
    google_id = coalesce(excluded.google_id, public.profiles.google_id),
    email_verified_at = coalesce(excluded.email_verified_at, public.profiles.email_verified_at),
    last_sign_in_at = coalesce(excluded.last_sign_in_at, public.profiles.last_sign_in_at);

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end $$;

revoke all on function public.create_profile_for_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_tracklyn on auth.users;
create trigger on_auth_user_created_tracklyn after insert on auth.users
  for each row execute function public.create_profile_for_auth_user();

drop trigger if exists on_auth_user_updated_tracklyn on auth.users;
create trigger on_auth_user_updated_tracklyn after update of email, email_confirmed_at, last_sign_in_at, raw_user_meta_data, raw_app_meta_data, phone on auth.users
  for each row execute function public.create_profile_for_auth_user();

-- Backfill existing auth.users into profiles & preferences (safe & preserves existing roles)
insert into public.profiles (id, email, full_name, avatar_path, auth_provider, google_id, email_verified_at, last_sign_in_at)
select
  u.id,
  coalesce(u.email, ''),
  left(coalesce(
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Gamer'
  ), 120),
  nullif(left(coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', ''), 512), ''),
  coalesce(nullif(u.raw_app_meta_data->>'provider', ''), 'email'),
  case when u.raw_app_meta_data->>'provider' = 'google'
    then nullif(left(coalesce(u.raw_user_meta_data->>'provider_id', u.raw_user_meta_data->>'sub', ''), 128), '')
    else null end,
  u.email_confirmed_at,
  u.last_sign_in_at
from auth.users u
on conflict (id) do update set
  email = case when excluded.email <> '' then excluded.email else public.profiles.email end,
  avatar_path = coalesce(nullif(public.profiles.avatar_path, ''), excluded.avatar_path),
  auth_provider = coalesce(nullif(excluded.auth_provider, ''), public.profiles.auth_provider),
  google_id = coalesce(excluded.google_id, public.profiles.google_id),
  email_verified_at = coalesce(excluded.email_verified_at, public.profiles.email_verified_at),
  last_sign_in_at = coalesce(excluded.last_sign_in_at, public.profiles.last_sign_in_at);

insert into public.user_preferences (user_id)
select p.id from public.profiles p
on conflict (user_id) do nothing;

grant update(full_name, phone, avatar_path, city, bio, gamer_tag) on public.profiles to authenticated;

create table if not exists public.roles (
  key text primary key check (key in ('SUPER_ADMIN','PLATFORM_ADMIN','VENUE_ADMIN','VENUE_OWNER','VENUE_STAFF','CUSTOMER')),
  name text not null,
  description text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.permissions (
  key text primary key check (char_length(key) between 3 and 100),
  description text not null default '',
  category text not null default 'general',
  created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  role_key text not null references public.roles(key) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);

insert into public.roles (key, name, description, is_admin) values
  ('SUPER_ADMIN', 'Super Admin', 'Complete platform control including admins, businesses, and global settings.', true),
  ('PLATFORM_ADMIN', 'Platform Admin', 'Manage approved businesses, venues, events, tournaments, bookings, and customers.', true),
  ('VENUE_ADMIN', 'Venue Admin', 'Manage assigned businesses, venues, availability, bookings, events, and tournaments.', true),
  ('VENUE_OWNER', 'Venue Owner', 'Legacy alias for organization owner / venue admin.', true),
  ('VENUE_STAFF', 'Venue Staff', 'Check-in customers and manage live occupancy for assigned venues.', false),
  ('CUSTOMER', 'Customer', 'Discover, explore, book venues, register for events/tournaments, and post reviews.', false)
on conflict (key) do update set
  name = excluded.name,
  description = excluded.description,
  is_admin = excluded.is_admin;

insert into public.permissions (key, description, category) values
  ('platform.settings.manage', 'Update global platform settings', 'platform'),
  ('admins.manage', 'Create, promote, and suspend administrators', 'platform'),
  ('organizations.read', 'View business organizations', 'organizations'),
  ('organizations.write', 'Create and update business organizations', 'organizations'),
  ('organizations.approve', 'Approve, reject, or suspend businesses', 'organizations'),
  ('organizations.delete', 'Archive or delete businesses', 'organizations'),
  ('venues.read', 'View venues, gamezones, and cafes', 'venues'),
  ('venues.write', 'Create and update venues and stations', 'venues'),
  ('venues.approve', 'Approve, reject, publish, or suspend venues', 'venues'),
  ('venues.delete', 'Soft-delete venues', 'venues'),
  ('events.read', 'View events', 'events'),
  ('events.write', 'Create and update events', 'events'),
  ('events.delete', 'Cancel or delete events', 'events'),
  ('tournaments.read', 'View tournaments', 'tournaments'),
  ('tournaments.write', 'Create and update tournaments', 'tournaments'),
  ('tournaments.delete', 'Cancel or delete tournaments', 'tournaments'),
  ('bookings.read', 'View scoped bookings', 'bookings'),
  ('bookings.read.all', 'View all platform bookings', 'bookings'),
  ('bookings.manage', 'Confirm, check-in, complete, or cancel bookings', 'bookings'),
  ('bookings.create.own', 'Create personal bookings', 'bookings'),
  ('customers.read', 'View customer directory', 'customers'),
  ('customers.manage', 'Suspend or reactivate customers', 'customers'),
  ('payments.read', 'View payment records', 'payments'),
  ('payments.refund', 'Initiate booking refunds', 'payments'),
  ('reviews.create', 'Submit reviews for completed bookings', 'reviews'),
  ('reviews.moderate', 'Publish or hide customer reviews', 'reviews'),
  ('analytics.platform', 'View platform-wide analytics', 'analytics'),
  ('analytics.venue', 'View scoped venue analytics', 'analytics'),
  ('occupancy.read', 'View venue occupancy data', 'occupancy'),
  ('occupancy.write', 'Record check-ins and sensor occupancy readings', 'occupancy'),
  ('audit.read', 'Inspect platform audit logs', 'audit')
on conflict (key) do nothing;

-- Grant all permissions to SUPER_ADMIN
insert into public.role_permissions (role_key, permission_key)
select 'SUPER_ADMIN', key from public.permissions
on conflict do nothing;

-- PLATFORM_ADMIN permissions
insert into public.role_permissions (role_key, permission_key)
select 'PLATFORM_ADMIN', key from public.permissions
where key not in ('platform.settings.manage', 'admins.manage', 'organizations.delete', 'venues.delete')
on conflict do nothing;

-- VENUE_ADMIN and VENUE_OWNER permissions
insert into public.role_permissions (role_key, permission_key)
select r.key, p.key
from (values ('VENUE_ADMIN'), ('VENUE_OWNER')) as r(key)
cross join (values
  ('organizations.read'), ('venues.read'), ('venues.write'),
  ('events.read'), ('events.write'), ('tournaments.read'), ('tournaments.write'),
  ('bookings.read'), ('bookings.manage'), ('payments.read'),
  ('analytics.venue'), ('occupancy.read'), ('occupancy.write')
) as p(key)
on conflict do nothing;

-- VENUE_STAFF permissions
insert into public.role_permissions (role_key, permission_key)
values
  ('VENUE_STAFF', 'venues.read'),
  ('VENUE_STAFF', 'bookings.read'),
  ('VENUE_STAFF', 'occupancy.read'),
  ('VENUE_STAFF', 'occupancy.write')
on conflict do nothing;

-- CUSTOMER permissions
insert into public.role_permissions (role_key, permission_key)
values
  ('CUSTOMER', 'venues.read'),
  ('CUSTOMER', 'events.read'),
  ('CUSTOMER', 'tournaments.read'),
  ('CUSTOMER', 'bookings.create.own'),
  ('CUSTOMER', 'reviews.create'),
  ('CUSTOMER', 'occupancy.read')
on conflict do nothing;

-- Helper RBAC functions
create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
  select exists(
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.account_status = 'ACTIVE'
      and p.role in ('SUPER_ADMIN', 'PLATFORM_ADMIN')
  );
$$;

create or replace function public.has_permission(p_permission text) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
  select exists(
    select 1
    from public.profiles p
    join public.role_permissions rp on rp.role_key = p.role
    where p.id = auth.uid()
      and p.account_status = 'ACTIVE'
      and rp.permission_key = p_permission
  );
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
revoke all on function public.has_permission(text) from public, anon;
grant execute on function public.has_permission(text) to authenticated;

-- =============================================================================
-- 2. ORGANIZATIONS EXTENSIONS
-- =============================================================================

alter table public.organizations
  add column if not exists description text not null default '' check (char_length(description) <= 4000),
  add column if not exists contact_email text check (contact_email is null or char_length(contact_email) <= 320),
  add column if not exists contact_phone text check (contact_phone is null or char_length(contact_phone) <= 32),
  add column if not exists city text not null default '' check (char_length(city) <= 120),
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists deleted_at timestamptz;

alter table public.organizations drop constraint if exists organizations_status_check;
alter table public.organizations add constraint organizations_status_check
  check (status in ('PENDING','ACTIVE','REJECTED','SUSPENDED','ARCHIVED'));

-- Prevent self-escalation to VENUE_OWNER on create_organization; server passes creator explicitly.
drop function if exists public.create_organization(text, text);
create or replace function public.create_organization(
  p_name text,
  p_slug text,
  p_created_by uuid default null
) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  v_id uuid;
  v_creator uuid := coalesce(p_created_by, auth.uid());
begin
  if auth.role() <> 'service_role' then
    raise exception 'Organizations must be registered via the backend API.' using errcode='42501';
  end if;
  if v_creator is null then
    raise exception 'Organization creator user ID is required.' using errcode='22023';
  end if;
  if char_length(trim(p_name)) not between 2 and 160 or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Invalid organization details' using errcode='22023';
  end if;
  insert into public.organizations(name,slug,status,created_by)
    values(trim(p_name),p_slug,'PENDING',v_creator) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.create_organization(text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_organization(text, text, uuid) to service_role;

-- =============================================================================
-- 3. VENUES, CATEGORIES, GAMEZONES, GAMING CAFES, PACKAGES, SLOTS
-- =============================================================================

create table if not exists public.venue_categories (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (char_length(description) <= 500),
  icon text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.venue_categories (name, slug, description, icon, sort_order) values
  ('PC Arena', 'pc-arena', 'High-refresh competitive PC gaming setups.', 'monitor', 1),
  ('Console Lounge', 'console-lounge', 'PS5, Xbox Series X, and couch co-op lounges.', 'gamepad-2', 2),
  ('VR Zone', 'vr-zone', 'Immersive virtual reality play areas and headsets.', 'glasses', 3),
  ('Sim Racing', 'sim-racing', 'Direct-drive racing simulators and cockpits.', 'gauge', 4),
  ('Gaming Cafe', 'gaming-cafe', 'Gaming stations paired with food and beverages.', 'coffee', 5),
  ('Esports Arena', 'esports-arena', 'Tournament-grade stages and spectator venues.', 'trophy', 6)
on conflict (slug) do nothing;

alter table public.venues
  add column if not exists venue_type text not null default 'GAMEZONE'
    check (venue_type in ('GAMEZONE','GAMING_CAFE','EVENT_VENUE','MIXED')),
  add column if not exists category_id uuid references public.venue_categories(id) on delete set null,
  add column if not exists is_featured boolean not null default false,
  add column if not exists capacity integer not null default 0 check (capacity >= 0),
  add column if not exists current_occupancy integer not null default 0 check (current_occupancy >= 0),
  add column if not exists occupancy_source text not null default 'ESTIMATED_FROM_BOOKINGS'
    check (occupancy_source in ('ESTIMATED_FROM_BOOKINGS','OBSERVED_CHECKIN','IOT_SENSOR')),
  add column if not exists base_hourly_rate_minor bigint not null default 0 check (base_hourly_rate_minor >= 0),
  add column if not exists rating_avg numeric(3,2) not null default 0 check (rating_avg between 0 and 5),
  add column if not exists review_count integer not null default 0 check (review_count >= 0),
  add column if not exists cover_image_url text,
  add column if not exists deleted_at timestamptz;

create index if not exists venues_type_public_idx on public.venues(venue_type, is_featured, city)
  where status='PUBLISHED' and approval_status='APPROVED' and deleted_at is null;

create table if not exists public.gamezones (
  venue_id uuid primary key references public.venues(id) on delete cascade,
  max_capacity integer not null default 0 check (max_capacity >= 0),
  equipment_summary text not null default '' check (char_length(equipment_summary) <= 2000),
  booking_duration_minutes integer not null default 60 check (booking_duration_minutes between 30 and 480),
  slot_interval_minutes integer not null default 60 check (slot_interval_minutes between 30 and 240),
  min_price_minor bigint not null default 0 check (min_price_minor >= 0),
  availability_notes text not null default '' check (char_length(availability_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gaming_cafes (
  venue_id uuid primary key references public.venues(id) on delete cascade,
  legacy_cafe_id uuid references public.cafes(id) on delete set null,
  pc_specs jsonb not null default '{}'::jsonb check (jsonb_typeof(pc_specs) = 'object'),
  console_availability jsonb not null default '{}'::jsonb check (jsonb_typeof(console_availability) = 'object'),
  station_count integer not null default 0 check (station_count >= 0),
  food_beverage_enabled boolean not null default true,
  hourly_rate_minor bigint not null default 0 check (hourly_rate_minor >= 0),
  packages_json jsonb not null default '[]'::jsonb check (jsonb_typeof(packages_json) = 'array'),
  services text[] not null default '{}',
  reservation_limit integer not null default 20 check (reservation_limit between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pricing_packages (
  id uuid primary key default extensions.gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  duration_minutes integer not null check (duration_minutes between 30 and 1440),
  price_minor bigint not null check (price_minor >= 0),
  currency char(3) not null default 'INR',
  includes_items text[] not null default '{}',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pricing_packages_venue_idx on public.pricing_packages(venue_id, is_active);

create table if not exists public.availability_slots (
  id uuid primary key default extensions.gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  station_id uuid references public.gaming_stations(id) on delete cascade,
  slot_date date not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null default 1 check (capacity >= 1),
  reserved_count integer not null default 0 check (reserved_count >= 0),
  is_blocked boolean not null default false,
  block_reason text,
  created_at timestamptz not null default now(),
  check (starts_at < ends_at),
  check (reserved_count <= capacity)
);
create index if not exists availability_slots_venue_date_idx on public.availability_slots(venue_id, slot_date);

-- =============================================================================
-- 4. EVENTS & REGISTRATIONS
-- =============================================================================

create table if not exists public.events (
  id uuid primary key default extensions.gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  venue_id uuid references public.venues(id) on delete set null,
  title text not null check (char_length(title) between 3 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (char_length(description) <= 10000),
  category text not null default 'Community' check (char_length(category) between 2 and 60),
  location text not null default '' check (char_length(location) <= 300),
  starts_at timestamptz not null,
  ends_at timestamptz,
  registration_deadline timestamptz,
  ticket_price_minor bigint not null default 0 check (ticket_price_minor >= 0),
  currency char(3) not null default 'INR',
  max_attendees integer not null default 100 check (max_attendees between 1 and 100000),
  registered_count integer not null default 0 check (registered_count >= 0),
  poster_url text,
  organizer_name text check (organizer_name is null or char_length(organizer_name) <= 160),
  is_featured boolean not null default false,
  status text not null default 'DRAFT' check (status in ('DRAFT','PUBLISHED','CANCELLED','COMPLETED')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at),
  check (registered_count <= max_attendees)
);
create index if not exists events_public_idx on public.events(starts_at, category)
  where status='PUBLISHED' and deleted_at is null;

create table if not exists public.event_tickets (
  id uuid primary key default extensions.gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  price_minor bigint not null default 0 check (price_minor >= 0),
  quantity_total integer not null check (quantity_total between 1 and 100000),
  quantity_sold integer not null default 0 check (quantity_sold >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (quantity_sold <= quantity_total)
);

create table if not exists public.event_registrations (
  id uuid primary key default extensions.gen_random_uuid(),
  reference text not null unique default ('EVT-' || upper(substr(replace(extensions.gen_random_uuid()::text,'-',''),1,10))),
  event_id uuid not null references public.events(id) on delete cascade,
  ticket_id uuid references public.event_tickets(id) on delete set null,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  quantity integer not null default 1 check (quantity between 1 and 20),
  unit_price_minor bigint not null default 0 check (unit_price_minor >= 0),
  total_amount_minor bigint not null default 0 check (total_amount_minor >= 0),
  status text not null default 'PENDING' check (status in ('PENDING','CONFIRMED','CANCELLED','CHECKED_IN','REFUNDED')),
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING','PAID','FREE','FAILED','REFUNDED')),
  idempotency_key text not null check (idempotency_key ~ '^[A-Za-z0-9_-]{8,128}$'),
  customer_name_snapshot text not null default '' check (char_length(customer_name_snapshot) <= 120),
  customer_email_snapshot text not null default '' check (char_length(customer_email_snapshot) <= 320),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, idempotency_key)
);
create index if not exists event_registrations_event_idx on public.event_registrations(event_id, status);
create index if not exists event_registrations_customer_idx on public.event_registrations(customer_id, created_at desc);

-- =============================================================================
-- 5. TOURNAMENTS EXTENSIONS, TEAMS, PARTICIPANTS & RESULTS
-- =============================================================================

alter table public.tournaments
  add column if not exists organization_id uuid references public.organizations(id) on delete set null,
  add column if not exists venue_id uuid references public.venues(id) on delete set null,
  add column if not exists format text not null default 'SINGLE_ELIMINATION'
    check (format in ('SINGLE_ELIMINATION','DOUBLE_ELIMINATION','ROUND_ROBIN','SWISS','BATTLE_ROYALE','CUSTOM')),
  add column if not exists registered_count integer not null default 0 check (registered_count >= 0),
  add column if not exists schedule_json jsonb not null default '[]'::jsonb check (jsonb_typeof(schedule_json) = 'array'),
  add column if not exists deleted_at timestamptz;

alter table public.tournaments drop constraint if exists tournaments_status_check;
alter table public.tournaments add constraint tournaments_status_check
  check (status in ('DRAFT','PUBLISHED','ONGOING','CANCELLED','COMPLETED'));

create table if not exists public.tournament_teams (
  id uuid primary key default extensions.gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  captain_id uuid not null references public.profiles(id) on delete restrict,
  members_json jsonb not null default '[]'::jsonb check (jsonb_typeof(members_json) = 'array'),
  created_at timestamptz not null default now(),
  unique (tournament_id, name)
);

create table if not exists public.tournament_participants (
  id uuid primary key default extensions.gen_random_uuid(),
  reference text not null unique default ('TRN-' || upper(substr(replace(extensions.gen_random_uuid()::text,'-',''),1,10))),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  team_id uuid references public.tournament_teams(id) on delete set null,
  gamer_tag text not null default '' check (char_length(gamer_tag) <= 80),
  entry_fee_minor bigint not null default 0 check (entry_fee_minor >= 0),
  status text not null default 'REGISTERED' check (status in ('PENDING','REGISTERED','CHECKED_IN','ELIMINATED','WITHDRAWN','CANCELLED')),
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING','PAID','FREE','FAILED','REFUNDED')),
  idempotency_key text not null check (idempotency_key ~ '^[A-Za-z0-9_-]{8,128}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, customer_id),
  unique (customer_id, idempotency_key)
);
create index if not exists tournament_participants_tournament_idx on public.tournament_participants(tournament_id, status);

create table if not exists public.tournament_results (
  id uuid primary key default extensions.gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  placement integer not null check (placement >= 1),
  participant_id uuid references public.tournament_participants(id) on delete set null,
  team_id uuid references public.tournament_teams(id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 160),
  prize_awarded_minor bigint not null default 0 check (prize_awarded_minor >= 0),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (tournament_id, placement)
);

-- =============================================================================
-- 6. BOOKING ITEMS, OCCUPANCY SNAPSHOTS, PLATFORM SETTINGS
-- =============================================================================

create table if not exists public.booking_items (
  id uuid primary key default extensions.gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  item_type text not null check (item_type in ('STATION','PACKAGE','ADDON','FOOD','OTHER')),
  reference_id uuid,
  name text not null check (char_length(name) between 1 and 160),
  quantity integer not null default 1 check (quantity >= 1),
  unit_price_minor bigint not null default 0 check (unit_price_minor >= 0),
  total_price_minor bigint not null default 0 check (total_price_minor >= 0),
  created_at timestamptz not null default now()
);
create index if not exists booking_items_booking_idx on public.booking_items(booking_id);

create table if not exists public.occupancy_snapshots (
  id bigint generated always as identity primary key,
  venue_id uuid not null references public.venues(id) on delete cascade,
  capacity integer not null check (capacity >= 0),
  occupied_count integer not null check (occupied_count >= 0),
  occupancy_percentage numeric(5,2) not null check (occupancy_percentage between 0 and 100),
  source text not null check (source in ('ESTIMATED_FROM_BOOKINGS','OBSERVED_CHECKIN','IOT_SENSOR')),
  sensor_device_id text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz not null default now()
);
create index if not exists occupancy_snapshots_venue_time_idx on public.occupancy_snapshots(venue_id, recorded_at desc);

create table if not exists public.platform_settings (
  key text primary key check (char_length(key) between 2 and 100),
  value jsonb not null default '{}'::jsonb,
  description text not null default '',
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (key, value, description) values
  ('platform_name', '"Tracklyn"'::jsonb, 'Public platform display name'),
  ('support_email', '"support@tracklyn.in"'::jsonb, 'Primary support email'),
  ('default_currency', '"INR"'::jsonb, 'Default billing currency'),
  ('booking_hold_minutes', '10'::jsonb, 'Pending booking hold duration before auto-expiry'),
  ('payments_mode', '"test"'::jsonb, 'Payment provider mode (test or live)'),
  ('allow_customer_cancellations', 'true'::jsonb, 'Whether customers can self-cancel upcoming bookings'),
  ('maintenance_mode', 'false'::jsonb, 'Platform maintenance toggle')
on conflict (key) do nothing;

-- Updated_at triggers on new tables
do $$ declare t text; begin
  foreach t in array array['gamezones','gaming_cafes','pricing_packages','events','event_registrations','tournament_participants'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- =============================================================================
-- 7. ATOMIC CONCURRENCY-SAFE RPCs (EVENTS, TOURNAMENTS, REVIEWS, OCCUPANCY)
-- =============================================================================

create or replace function public.register_for_event_atomic(
  p_event_id uuid,
  p_customer_id uuid,
  p_quantity integer,
  p_idempotency_key text,
  p_ticket_id uuid default null
) returns table(registration_id uuid, registration_reference text, total_amount_minor bigint, status text, payment_status text)
language plpgsql security definer set search_path=pg_catalog,public,extensions as $$
declare
  ev public.events%rowtype;
  tk public.event_tickets%rowtype;
  cust public.profiles%rowtype;
  existing public.event_registrations%rowtype;
  unit_price bigint;
  total_price bigint;
  reg_status text;
  pay_status text;
  created public.event_registrations%rowtype;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Server authorization required' using errcode='42501';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Ticket quantity must be between 1 and 20' using errcode='22023';
  end if;
  if p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then
    raise exception 'Invalid idempotency key' using errcode='22023';
  end if;

  select * into existing from public.event_registrations
    where customer_id = p_customer_id and idempotency_key = p_idempotency_key;
  if found then
    return query select existing.id, existing.reference, existing.total_amount_minor, existing.status, existing.payment_status;
    return;
  end if;

  select * into cust from public.profiles where id = p_customer_id and account_status = 'ACTIVE';
  if not found then
    raise exception 'Active customer profile required' using errcode='P0002';
  end if;

  select * into ev from public.events where id = p_event_id and deleted_at is null for update;
  if not found or ev.status <> 'PUBLISHED' then
    raise exception 'Event is not open for registration' using errcode='P0002';
  end if;
  if ev.registration_deadline is not null and ev.registration_deadline < now() then
    raise exception 'Event registration deadline has passed' using errcode='23514';
  end if;
  if ev.registered_count + p_quantity > ev.max_attendees then
    raise exception 'Not enough seats remaining for this event' using errcode='23505';
  end if;

  unit_price := ev.ticket_price_minor;
  if p_ticket_id is not null then
    select * into tk from public.event_tickets where id = p_ticket_id and event_id = ev.id and is_active = true for update;
    if not found then
      raise exception 'Selected ticket tier is unavailable' using errcode='P0002';
    end if;
    if tk.quantity_sold + p_quantity > tk.quantity_total then
      raise exception 'Selected ticket tier is sold out' using errcode='23505';
    end if;
    unit_price := tk.price_minor;
    update public.event_tickets set quantity_sold = quantity_sold + p_quantity where id = tk.id;
  end if;

  total_price := unit_price * p_quantity;
  if total_price = 0 then
    reg_status := 'CONFIRMED';
    pay_status := 'FREE';
  else
    reg_status := 'PENDING';
    pay_status := 'PENDING';
  end if;

  update public.events set registered_count = registered_count + p_quantity where id = ev.id;

  insert into public.event_registrations(
    event_id, ticket_id, customer_id, quantity, unit_price_minor, total_amount_minor,
    status, payment_status, idempotency_key, customer_name_snapshot, customer_email_snapshot
  ) values (
    ev.id, p_ticket_id, cust.id, p_quantity, unit_price, total_price,
    reg_status, pay_status, p_idempotency_key, cust.full_name, cust.email
  ) returning * into created;

  return query select created.id, created.reference, created.total_amount_minor, created.status, created.payment_status;
end $$;

create or replace function public.register_for_tournament_atomic(
  p_tournament_id uuid,
  p_customer_id uuid,
  p_gamer_tag text,
  p_idempotency_key text,
  p_team_name text default null,
  p_members jsonb default '[]'::jsonb
) returns table(participant_id uuid, registration_reference text, entry_fee_minor bigint, status text, payment_status text)
language plpgsql security definer set search_path=pg_catalog,public,extensions as $$
declare
  tr public.tournaments%rowtype;
  cust public.profiles%rowtype;
  existing public.tournament_participants%rowtype;
  v_team_id uuid := null;
  v_status text;
  v_pay_status text;
  created public.tournament_participants%rowtype;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Server authorization required' using errcode='42501';
  end if;
  if p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then
    raise exception 'Invalid idempotency key' using errcode='22023';
  end if;

  select * into existing from public.tournament_participants
    where customer_id = p_customer_id and idempotency_key = p_idempotency_key;
  if found then
    return query select existing.id, existing.reference, existing.entry_fee_minor, existing.status, existing.payment_status;
    return;
  end if;

  select * into cust from public.profiles where id = p_customer_id and account_status = 'ACTIVE';
  if not found then
    raise exception 'Active customer profile required' using errcode='P0002';
  end if;

  select * into tr from public.tournaments where id = p_tournament_id and deleted_at is null for update;
  if not found or tr.status <> 'PUBLISHED' then
    raise exception 'Tournament is not open for registration' using errcode='P0002';
  end if;
  if tr.registration_deadline < now() then
    raise exception 'Tournament registration deadline has passed' using errcode='23514';
  end if;
  if tr.registered_count + 1 > tr.total_slots then
    raise exception 'Tournament is already full' using errcode='23505';
  end if;

  if exists (
    select 1 from public.tournament_participants
    where tournament_id = tr.id and customer_id = cust.id and status not in ('CANCELLED','WITHDRAWN')
  ) then
    raise exception 'You are already registered for this tournament' using errcode='23505';
  end if;

  if tr.team_size > 1 and nullif(trim(coalesce(p_team_name,'')), '') is not null then
    insert into public.tournament_teams(tournament_id, name, captain_id, members_json)
      values (tr.id, trim(p_team_name), cust.id, coalesce(p_members, '[]'::jsonb))
      returning id into v_team_id;
  end if;

  if tr.entry_fee_minor = 0 then
    v_status := 'REGISTERED';
    v_pay_status := 'FREE';
  else
    v_status := 'PENDING';
    v_pay_status := 'PENDING';
  end if;

  update public.tournaments set registered_count = registered_count + 1 where id = tr.id;

  insert into public.tournament_participants(
    tournament_id, customer_id, team_id, gamer_tag, entry_fee_minor, status, payment_status, idempotency_key
  ) values (
    tr.id, cust.id, v_team_id, left(coalesce(p_gamer_tag, cust.gamer_tag, cust.full_name), 80),
    tr.entry_fee_minor, v_status, v_pay_status, p_idempotency_key
  ) returning * into created;

  return query select created.id, created.reference, created.entry_fee_minor, created.status, created.payment_status;
end $$;

-- Recalculate venue rating average when a review is published/updated
create or replace function public.refresh_venue_rating() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_id uuid := coalesce(new.venue_id, old.venue_id);
begin
  update public.venues v set
    rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.venue_id = v_id and r.moderation_status = 'PUBLISHED'), 0),
    review_count = coalesce((select count(*)::integer from public.reviews r where r.venue_id = v_id and r.moderation_status = 'PUBLISHED'), 0)
  where v.id = v_id;
  return coalesce(new, old);
end $$;

drop trigger if exists reviews_refresh_venue_rating on public.reviews;
create trigger reviews_refresh_venue_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_venue_rating();

revoke all on function public.register_for_event_atomic(uuid,uuid,integer,text,uuid) from public, anon, authenticated;
grant execute on function public.register_for_event_atomic(uuid,uuid,integer,text,uuid) to service_role;
revoke all on function public.register_for_tournament_atomic(uuid,uuid,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.register_for_tournament_atomic(uuid,uuid,text,text,text,jsonb) to service_role;

-- =============================================================================
-- 8. STORAGE BUCKETS (EVENT POSTERS, AVATARS)
-- =============================================================================

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values
  ('event-posters', 'event-posters', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- =============================================================================
-- 9. ROW LEVEL SECURITY POLICIES FOR NEW TABLES
-- =============================================================================

alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.venue_categories enable row level security;
alter table public.gamezones enable row level security;
alter table public.gaming_cafes enable row level security;
alter table public.pricing_packages enable row level security;
alter table public.availability_slots enable row level security;
alter table public.events enable row level security;
alter table public.event_tickets enable row level security;
alter table public.event_registrations enable row level security;
alter table public.tournament_teams enable row level security;
alter table public.tournament_participants enable row level security;
alter table public.tournament_results enable row level security;
alter table public.booking_items enable row level security;
alter table public.occupancy_snapshots enable row level security;
alter table public.platform_settings enable row level security;

-- Public readable catalogs
drop policy if exists roles_public_read on public.roles;
create policy roles_public_read on public.roles for select to authenticated using (true);
drop policy if exists permissions_admin_read on public.permissions;
create policy permissions_admin_read on public.permissions for select to authenticated using (public.is_platform_admin());
drop policy if exists role_permissions_admin_read on public.role_permissions;
create policy role_permissions_admin_read on public.role_permissions for select to authenticated using (public.is_platform_admin());

drop policy if exists venue_categories_public_read on public.venue_categories;
create policy venue_categories_public_read on public.venue_categories for select to anon, authenticated using (true);

drop policy if exists gamezones_visible_read on public.gamezones;
create policy gamezones_visible_read on public.gamezones for select to anon, authenticated
  using (exists (
    select 1 from public.venues v where v.id = venue_id
      and ((v.status = 'PUBLISHED' and v.approval_status = 'APPROVED' and v.deleted_at is null)
        or public.is_org_member(v.organization_id) or public.is_platform_admin())
  ));

drop policy if exists gaming_cafes_visible_read on public.gaming_cafes;
create policy gaming_cafes_visible_read on public.gaming_cafes for select to anon, authenticated
  using (exists (
    select 1 from public.venues v where v.id = venue_id
      and ((v.status = 'PUBLISHED' and v.approval_status = 'APPROVED' and v.deleted_at is null)
        or public.is_org_member(v.organization_id) or public.is_platform_admin())
  ));

drop policy if exists pricing_packages_visible_read on public.pricing_packages;
create policy pricing_packages_visible_read on public.pricing_packages for select to anon, authenticated
  using (is_active and exists (
    select 1 from public.venues v where v.id = venue_id
      and ((v.status = 'PUBLISHED' and v.approval_status = 'APPROVED' and v.deleted_at is null)
        or public.is_org_member(v.organization_id) or public.is_platform_admin())
  ));

drop policy if exists availability_slots_visible_read on public.availability_slots;
create policy availability_slots_visible_read on public.availability_slots for select to anon, authenticated
  using (exists (
    select 1 from public.venues v where v.id = venue_id
      and ((v.status = 'PUBLISHED' and v.approval_status = 'APPROVED' and v.deleted_at is null)
        or public.is_org_member(v.organization_id) or public.is_platform_admin())
  ));

drop policy if exists events_visible_read on public.events;
create policy events_visible_read on public.events for select to anon, authenticated
  using ((status = 'PUBLISHED' and deleted_at is null) or public.is_platform_admin()
    or (organization_id is not null and public.is_org_member(organization_id)));

drop policy if exists event_tickets_visible_read on public.event_tickets;
create policy event_tickets_visible_read on public.event_tickets for select to anon, authenticated
  using (is_active and exists (
    select 1 from public.events e where e.id = event_id
      and ((e.status = 'PUBLISHED' and e.deleted_at is null) or public.is_platform_admin())
  ));

drop policy if exists event_registrations_owner_read on public.event_registrations;
create policy event_registrations_owner_read on public.event_registrations for select to authenticated
  using (customer_id = auth.uid() or public.is_platform_admin());

drop policy if exists tournaments_public_read on public.tournaments;
create policy tournaments_public_read on public.tournaments for select to anon, authenticated
  using ((status in ('PUBLISHED','ONGOING','COMPLETED') and deleted_at is null) or public.is_platform_admin());

drop policy if exists tournament_teams_public_read on public.tournament_teams;
create policy tournament_teams_public_read on public.tournament_teams for select to anon, authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and (t.status in ('PUBLISHED','ONGOING','COMPLETED') or public.is_platform_admin())));

drop policy if exists tournament_participants_owner_read on public.tournament_participants;
create policy tournament_participants_owner_read on public.tournament_participants for select to authenticated
  using (customer_id = auth.uid() or public.is_platform_admin());

drop policy if exists tournament_results_public_read on public.tournament_results;
create policy tournament_results_public_read on public.tournament_results for select to anon, authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and t.status in ('PUBLISHED','ONGOING','COMPLETED')));

drop policy if exists booking_items_authorized_read on public.booking_items;
create policy booking_items_authorized_read on public.booking_items for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id and (b.customer_id = auth.uid() or public.is_platform_admin())));

drop policy if exists occupancy_snapshots_public_read on public.occupancy_snapshots;
create policy occupancy_snapshots_public_read on public.occupancy_snapshots for select to anon, authenticated
  using (exists (select 1 from public.venues v where v.id = venue_id and v.status = 'PUBLISHED' and v.approval_status = 'APPROVED' and v.deleted_at is null));

drop policy if exists platform_settings_admin_read on public.platform_settings;
create policy platform_settings_admin_read on public.platform_settings for select to authenticated
  using (public.is_platform_admin());

-- Grants (all writes go through the NestJS backend with service_role!)
revoke all on table public.roles, public.permissions, public.role_permissions,
  public.venue_categories, public.gamezones, public.gaming_cafes, public.pricing_packages,
  public.availability_slots, public.events, public.event_tickets, public.event_registrations,
  public.tournament_teams, public.tournament_participants, public.tournament_results,
  public.booking_items, public.occupancy_snapshots, public.platform_settings
from anon, authenticated;

grant select on public.venue_categories, public.gamezones, public.gaming_cafes,
  public.pricing_packages, public.availability_slots, public.events, public.event_tickets,
  public.tournament_teams, public.tournament_results, public.occupancy_snapshots
to anon, authenticated;

grant select on public.roles, public.permissions, public.role_permissions,
  public.event_registrations, public.tournament_participants, public.booking_items,
  public.platform_settings
to authenticated;

-- Allow platform admins to read profiles/organizations/venues/bookings/payments/reviews via RLS too
drop policy if exists profiles_admin_select on public.profiles;
create policy profiles_admin_select on public.profiles for select to authenticated
  using (public.is_platform_admin());
drop policy if exists organizations_admin_select on public.organizations;
create policy organizations_admin_select on public.organizations for select to authenticated
  using (public.is_platform_admin());
drop policy if exists venues_admin_select on public.venues;
create policy venues_admin_select on public.venues for select to authenticated
  using (public.is_platform_admin());
drop policy if exists bookings_admin_select on public.bookings;
create policy bookings_admin_select on public.bookings for select to authenticated
  using (public.is_platform_admin());
drop policy if exists payments_admin_select on public.payments;
create policy payments_admin_select on public.payments for select to authenticated
  using (public.is_platform_admin());
drop policy if exists audit_logs_admin_select on public.audit_logs;
create policy audit_logs_admin_select on public.audit_logs for select to authenticated
  using (public.is_platform_admin());

-- =============================================================================
-- 10. REALTIME PUBLICATION
-- =============================================================================

do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['venues','events','tournaments','bookings','notifications','occupancy_snapshots','event_registrations','tournament_participants'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
