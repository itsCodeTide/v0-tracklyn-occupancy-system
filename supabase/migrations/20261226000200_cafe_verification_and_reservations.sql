-- Verified cafe directory and customer visit reservations. No demo cafe data is inserted.
create table public.cafes (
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
create index cafes_public_idx on public.cafes(city,name) where status='PUBLISHED' and verification_status='VERIFIED';
create trigger cafes_updated_at before update on public.cafes for each row execute function public.set_updated_at();

create table public.cafe_menu_items (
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
create index cafe_menu_public_idx on public.cafe_menu_items(cafe_id,is_available,name);
create trigger cafe_menu_items_updated_at before update on public.cafe_menu_items for each row execute function public.set_updated_at();

create table public.cafe_reservations (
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
create index cafe_reservations_customer_idx on public.cafe_reservations(customer_id,starts_at desc);
create index cafe_reservations_cafe_idx on public.cafe_reservations(cafe_id,starts_at desc);
create trigger cafe_reservations_updated_at before update on public.cafe_reservations for each row execute function public.set_updated_at();

alter table public.cafes enable row level security;
alter table public.cafe_menu_items enable row level security;
alter table public.cafe_reservations enable row level security;
create policy cafes_verified_public on public.cafes for select to anon,authenticated
  using(status='PUBLISHED' and verification_status='VERIFIED');
create policy cafe_menu_verified_public on public.cafe_menu_items for select to anon,authenticated
  using(is_available and exists(select 1 from public.cafes c where c.id=cafe_id and c.status='PUBLISHED' and c.verification_status='VERIFIED'));
create policy cafe_reservations_customer_read on public.cafe_reservations for select to authenticated
  using(customer_id=auth.uid());
revoke all on table public.cafes,public.cafe_menu_items,public.cafe_reservations from anon,authenticated;
grant select(id,name,slug,address_line,city,timezone,description,verification_status,status,created_at)
  on public.cafes to anon,authenticated;
grant select on public.cafe_menu_items to anon,authenticated;
grant select on public.cafe_reservations to authenticated;
comment on table public.cafes is 'Cafe identity contact data and verification status; public reads are limited to verified published cafes.';
comment on table public.cafe_reservations is 'Customer cafe visit reservations; public clients only read their own reservations.';
