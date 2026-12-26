-- Tracklyn core storage. Apply with Supabase migrations, never from a browser client.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;

create table public.profiles (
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

create table public.user_preferences (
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

create table public.organizations (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'ACTIVE' check (status in ('ACTIVE','SUSPENDED','ARCHIVED')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('OWNER','ADMIN','MANAGER','STAFF')),
  status text not null default 'ACTIVE' check (status in ('INVITED','ACTIVE','SUSPENDED')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id,user_id)
);
create index organization_members_user_idx on public.organization_members(user_id,status);

create table public.venues (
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
create index venues_org_idx on public.venues(organization_id,status);
create index venues_city_idx on public.venues(city) where status='PUBLISHED' and approval_status='APPROVED';

create table public.venue_images (
  id uuid primary key default extensions.gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  storage_path text not null check (char_length(storage_path) <= 512),
  alt_text text not null default '' check (char_length(alt_text) <= 250),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  unique (venue_id,storage_path)
);
create table public.venue_facilities (
  venue_id uuid not null references public.venues(id) on delete cascade,
  facility text not null check (char_length(facility) between 1 and 80),
  primary key (venue_id,facility)
);
create table public.venue_operating_hours (
  venue_id uuid not null references public.venues(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time,
  closes_at time,
  is_closed boolean not null default false,
  primary key (venue_id,weekday),
  check ((is_closed and opens_at is null and closes_at is null) or
         (not is_closed and opens_at is not null and closes_at is not null and opens_at < closes_at))
);

create table public.gaming_stations (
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
create index gaming_stations_venue_idx on public.gaming_stations(venue_id,status,category);

create table public.bookings (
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
create index bookings_customer_idx on public.bookings(customer_id,created_at desc);
create index bookings_venue_start_idx on public.bookings(venue_id,starts_at);
create index bookings_expiring_idx on public.bookings(hold_expires_at) where status='PENDING_PAYMENT';

create table public.booking_status_history (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
create index booking_history_idx on public.booking_status_history(booking_id,created_at);

create table public.payments (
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
create index payments_customer_idx on public.payments(customer_id,created_at desc);
create index payments_booking_idx on public.payments(booking_id);

create table public.payment_webhook_events (
  id uuid primary key default extensions.gen_random_uuid(),
  provider text not null check (provider='RAZORPAY'),
  provider_event_id text not null,
  event_type text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider,provider_event_id)
);
create table public.refunds (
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

create table public.gaming_sessions (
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
create unique index one_active_session_per_station on public.gaming_sessions(station_id) where status='ACTIVE';
create index gaming_sessions_customer_idx on public.gaming_sessions(customer_id,started_at desc);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id,venue_id)
);
create table public.reviews (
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
create index reviews_published_idx on public.reviews(venue_id,created_at desc) where moderation_status='PUBLISHED';

create table public.notifications (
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
create index notifications_user_idx on public.notifications(user_id,created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  action text not null check (char_length(action) between 1 and 120),
  target_type text not null check (char_length(target_type) <= 80),
  target_id text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata)='object'),
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs(organization_id,created_at desc);

create function public.set_updated_at() returns trigger language plpgsql
set search_path=pg_catalog,public as $$
begin new.updated_at:=now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','user_preferences','organizations','organization_members','venues','gaming_stations','bookings','payments','gaming_sessions','reviews'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t);
  end loop;
end $$;

create function public.create_profile_for_auth_user() returns trigger language plpgsql
security definer set search_path=pg_catalog,public as $$
begin
  insert into public.profiles(id,email,full_name)
    values(new.id,coalesce(new.email,''),left(coalesce(new.raw_user_meta_data->>'full_name',''),120));
  insert into public.user_preferences(user_id) values(new.id);
  return new;
end $$;
revoke all on function public.create_profile_for_auth_user() from public,anon,authenticated;
create trigger on_auth_user_created_tracklyn after insert on auth.users
  for each row execute function public.create_profile_for_auth_user();
-- Backfill Supabase Auth accounts that existed before this migration.
insert into public.profiles(id,email,full_name)
  select u.id,coalesce(u.email,''),left(coalesce(u.raw_user_meta_data->>'full_name',''),120) from auth.users u
  on conflict(id) do nothing;
insert into public.user_preferences(user_id)
  select p.id from public.profiles p on conflict(user_id) do nothing;

create function public.is_org_member(p_org uuid,p_roles text[] default null) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
  select exists(select 1 from public.organization_members m
    join public.profiles p on p.id=m.user_id and p.account_status='ACTIVE'
    where m.organization_id=p_org and m.user_id=auth.uid() and m.status='ACTIVE'
      and (p_roles is null or m.role=any(p_roles)));
$$;

create function public.create_organization(p_name text,p_slug text) returns uuid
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

create function public.create_booking_hold(p_station uuid,p_start timestamptz,p_end timestamptz,p_key text)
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

create function public.record_razorpay_order(p_booking uuid,p_order text,p_amount bigint)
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

create function public.record_verified_razorpay_payment(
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

create function public.log_booking_status_change() returns trigger language plpgsql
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

create policy profiles_self_select on public.profiles for select to authenticated using(id=auth.uid());
create policy profiles_self_update on public.profiles for update to authenticated
  using(id=auth.uid() and account_status='ACTIVE') with check(id=auth.uid() and account_status='ACTIVE');
create policy preferences_self_select on public.user_preferences for select to authenticated using(user_id=auth.uid());
create policy preferences_self_update on public.user_preferences for update to authenticated
  using(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'))
  with check(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'));

create policy organizations_member_select on public.organizations for select to authenticated
  using(public.is_org_member(id));
create policy members_org_select on public.organization_members for select to authenticated
  using(user_id=auth.uid() or public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER']));

create policy venues_visible_select on public.venues for select to anon,authenticated
  using((status='PUBLISHED' and approval_status='APPROVED') or public.is_org_member(organization_id));
create policy venues_member_insert on public.venues for insert to authenticated
  with check(public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER'])
    and status in ('DRAFT','PENDING_APPROVAL') and approval_status='PENDING');
create policy venues_manager_update on public.venues for update to authenticated
  using(public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER']))
  with check(public.is_org_member(organization_id,array['OWNER','ADMIN','MANAGER']) and status<>'SUSPENDED');
create policy venue_images_visible on public.venue_images for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
create policy venue_images_manage on public.venue_images for all to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])));
create policy venue_facilities_visible on public.venue_facilities for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
create policy venue_facilities_manage on public.venue_facilities for all to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])));
create policy venue_hours_visible on public.venue_operating_hours for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
create policy venue_hours_manage on public.venue_operating_hours for all to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER'])));

create policy stations_visible_select on public.gaming_stations for select to anon,authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and
    ((v.status='PUBLISHED' and v.approval_status='APPROVED') or public.is_org_member(v.organization_id))));
create policy stations_staff_insert on public.gaming_stations for insert to authenticated
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER','STAFF'])));
create policy stations_staff_update on public.gaming_stations for update to authenticated
  using(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER','STAFF'])))
  with check(exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id,array['OWNER','ADMIN','MANAGER','STAFF'])));

create policy bookings_customer_or_venue_select on public.bookings for select to authenticated
  using(customer_id=auth.uid() or exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id)));
create policy booking_history_authorized_select on public.booking_status_history for select to authenticated
  using(exists(select 1 from public.bookings b where b.id=booking_id and
    (b.customer_id=auth.uid() or exists(select 1 from public.venues v where v.id=b.venue_id and public.is_org_member(v.organization_id)))));
create policy payments_authorized_select on public.payments for select to authenticated
  using(customer_id=auth.uid() or exists(select 1 from public.bookings b join public.venues v on v.id=b.venue_id
    where b.id=booking_id and public.is_org_member(v.organization_id)));
create policy refunds_authorized_select on public.refunds for select to authenticated
  using(exists(select 1 from public.bookings b join public.venues v on v.id=b.venue_id
    where b.id=booking_id and (b.customer_id=auth.uid() or public.is_org_member(v.organization_id))));
create policy sessions_authorized_select on public.gaming_sessions for select to authenticated
  using(customer_id=auth.uid() or exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id)));

create policy favorites_manage_self on public.favorites for all to authenticated
  using(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'))
  with check(user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.account_status='ACTIVE'));
create policy reviews_public_select on public.reviews for select to anon using(moderation_status='PUBLISHED');
create policy reviews_authorized_select on public.reviews for select to authenticated
  using(moderation_status='PUBLISHED' or customer_id=auth.uid() or
    exists(select 1 from public.venues v where v.id=venue_id and public.is_org_member(v.organization_id)));
create policy reviews_eligible_insert on public.reviews for insert to authenticated
  with check(customer_id=auth.uid() and moderation_status='PENDING' and exists(
    select 1 from public.bookings b where b.id=booking_id and b.customer_id=auth.uid()
      and b.venue_id=public.reviews.venue_id and b.status='COMPLETED'));
create policy notifications_select_self on public.notifications for select to authenticated using(user_id=auth.uid());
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
revoke all on function public.create_organization(text,text) from public,anon;
grant execute on function public.create_organization(text,text) to authenticated;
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
