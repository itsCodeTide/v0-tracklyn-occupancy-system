-- Store ratings from the existing Firebase customer accounts in Supabase.
create table public.venue_ratings (
  id uuid primary key default extensions.gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  firebase_uid text not null check (char_length(firebase_uid) between 1 and 128),
  customer_email text not null check (char_length(customer_email) between 3 and 320),
  customer_name text not null default '' check (char_length(customer_name)<=120),
  rating smallint not null check (rating between 1 and 5),
  review text not null default '' check (char_length(review)<=2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(venue_id,firebase_uid)
);
create index venue_ratings_public_idx on public.venue_ratings(venue_id,created_at desc);
create trigger venue_ratings_updated_at before update on public.venue_ratings for each row execute function public.set_updated_at();
alter table public.venue_ratings enable row level security;
create policy venue_ratings_public_read on public.venue_ratings for select to anon,authenticated using(exists(
  select 1 from public.venues v where v.id=venue_id and v.status='PUBLISHED' and v.approval_status='APPROVED'
));
revoke all on public.venue_ratings from anon,authenticated;
grant select(id,venue_id,customer_name,rating,review,created_at,updated_at) on public.venue_ratings to anon,authenticated;
grant all on public.venue_ratings to service_role;
