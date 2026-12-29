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
create trigger on_auth_user_created_tracklyn
  after insert on auth.users
  for each row execute function public.create_profile_for_auth_user();

drop trigger if exists on_auth_user_updated_tracklyn on auth.users;
create trigger on_auth_user_updated_tracklyn
  after update of email, email_confirmed_at, last_sign_in_at, raw_user_meta_data, raw_app_meta_data, phone on auth.users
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

