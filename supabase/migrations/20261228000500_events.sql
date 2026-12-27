-- Persist the event catalogue that was previously bundled in the frontend.
create table public.events (
  id uuid primary key default extensions.gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (char_length(description) <= 5000),
  image_url text check (image_url is null or image_url ~ '^https://'),
  location text not null default '' check (char_length(location) <= 300),
  starts_at timestamptz not null,
  price_minor bigint not null default 0 check (price_minor between 0 and 100000000),
  category text not null check (char_length(category) between 1 and 80),
  total_seats integer not null check (total_seats between 1 and 1000000),
  available_seats integer not null check (available_seats between 0 and total_seats),
  featured boolean not null default false,
  organizer text not null default '' check (char_length(organizer) <= 160),
  status text not null default 'PUBLISHED' check (status in ('DRAFT','PUBLISHED','CANCELLED','COMPLETED')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_public_idx on public.events(starts_at) where status='PUBLISHED';
create trigger events_updated_at before update on public.events for each row execute function public.set_updated_at();
alter table public.events enable row level security;
create policy events_public_read on public.events for select to anon,authenticated using(status='PUBLISHED');
revoke all on public.events from anon,authenticated;
grant select on public.events to anon,authenticated;
grant all on public.events to service_role;

insert into public.events(title,slug,description,image_url,location,starts_at,price_minor,category,total_seats,available_seats,featured,organizer,status)
values
  ('Gaming Expo 2026','gaming-expo-2026','The largest gaming expo in South India featuring new game launches, hardware showcases, cosplay competitions, and meet & greets with popular streamers.','https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800','Surat International Exhibition Centre','2026-05-01 09:00:00 Asia/Kolkata',99900,'Expo',5000,3200,true,'GameCon India','PUBLISHED'),
  ('Streamer Meetup Night','streamer-meetup-night','Meet your favorite gaming streamers in person! Featuring MortaL, Scout, Jonathan, and more.','https://images.unsplash.com/photo-1598550476439-6847785fcea6?w=800','VR Mall, Surat','2026-04-18 18:00:00 Asia/Kolkata',59900,'Meetup',500,85,true,'Tracklyn Events','PUBLISHED'),
  ('Retro Gaming Night','retro-gaming-night','Nostalgia-filled evening with classic games, arcade challenges, and retro music. Free pizza and drinks included!','https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800','Retro Gaming Lounge, Ring Road, Surat','2026-04-12 19:00:00 Asia/Kolkata',29900,'Social',50,12,false,'Retro Gaming Lounge','PUBLISHED'),
  ('VR Experience Workshop','vr-experience-workshop','Learn about VR technology, try different headsets, and experience immersive gaming. Perfect for beginners!','https://images.unsplash.com/photo-1617802690992-15d93263d3a9?w=800','VR World Hub, Athwa, Surat','2026-04-22 11:00:00 Asia/Kolkata',49900,'Workshop',30,18,false,'VR World Hub','PUBLISHED')
on conflict(slug) do nothing;
