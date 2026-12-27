-- Venue presentation, cafe photos, and real admin-managed tournaments.
alter table public.venues add column game_titles text[] not null default '{}';
alter table public.cafes add column image_path text;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('cafe-images','cafe-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create table public.tournaments (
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
create index tournaments_public_idx on public.tournaments(starts_at) where status='PUBLISHED';
create trigger tournaments_updated_at before update on public.tournaments for each row execute function public.set_updated_at();
alter table public.tournaments enable row level security;
create policy tournaments_public_read on public.tournaments for select to anon,authenticated using(status='PUBLISHED');
grant select on public.tournaments to anon,authenticated;
grant select(id,name,slug,address_line,city,timezone,description,verification_status,status,created_at,image_path)
  on public.cafes to anon,authenticated;
