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
create trigger app_bookings_updated_at before update on public.app_bookings
  for each row execute function public.set_updated_at();
alter table public.app_bookings enable row level security;
create policy app_bookings_owner_read on public.app_bookings for select to authenticated using(user_id=auth.uid());
create policy app_bookings_owner_insert on public.app_bookings for insert to authenticated with check(user_id=auth.uid());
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
create policy app_payments_owner_read on public.app_payments for select to authenticated using(user_id=auth.uid());
create policy app_payments_owner_insert on public.app_payments for insert to authenticated
  with check(user_id=auth.uid() and exists(select 1 from public.app_bookings b where b.id=booking_id and b.user_id=auth.uid()));
revoke all on public.app_payments from anon,authenticated;
grant select,insert on public.app_payments to authenticated;
