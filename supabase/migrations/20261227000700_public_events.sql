create table public.events (
  id uuid primary key default extensions.gen_random_uuid(),
  title text not null check(char_length(title) between 3 and 160),
  slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check(char_length(description)<=5000),
  category text not null check(char_length(category) between 2 and 80),
  location text not null default '' check(char_length(location)<=300),
  starts_at timestamptz not null,
  price_minor bigint not null default 0 check(price_minor between 0 and 100000000),
  total_seats integer not null check(total_seats between 1 and 100000),
  image_url text,
  featured boolean not null default false,
  status text not null default 'DRAFT' check(status in ('DRAFT','PUBLISHED','CANCELLED','COMPLETED')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_public_idx on public.events(starts_at) where status='PUBLISHED';
create trigger events_updated_at before update on public.events for each row execute function public.set_updated_at();
alter table public.events enable row level security;
create policy events_public_read on public.events for select to anon,authenticated using(status='PUBLISHED');
grant select(id,title,slug,description,category,location,starts_at,price_minor,total_seats,image_url,featured,status)
  on public.events to anon,authenticated;
grant select(game_titles) on public.venues to anon,authenticated;

alter table public.app_bookings add column order_items jsonb not null default '[]'::jsonb
  check(jsonb_typeof(order_items)='array');
grant insert(order_items) on public.app_bookings to authenticated;

do $$
declare t text;
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    foreach t in array array['venues','gaming_stations','venue_images','venue_facilities','venue_operating_hours','cafes','cafe_menu_items','cafe_reservations','tournaments','events'] loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
        execute format('alter publication supabase_realtime add table public.%I',t);
      end if;
    end loop;
  end if;
end $$;
