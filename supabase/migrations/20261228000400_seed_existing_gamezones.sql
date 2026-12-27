-- Keep the six game zones that were previously shipped as client-side seed data.
-- Platform-owned legacy venues have no individual admin creator.
alter table public.organizations alter column created_by drop not null;

with legacy(name,slug,description,city,address_line,game_titles,seat_count,hourly_rate_minor,category) as (
  values
    ('Cyber Arena Pro','cyber-arena-pro','Premium gaming zone with high-end PCs, RTX 4090 graphics, 240Hz monitors, and ergonomic gaming chairs. Perfect for competitive gaming and streaming.','Surat','Adajan','{"Valorant","CS2","Apex Legends"}'::text[],40,29900,'PC'),
    ('Console Kingdom','console-kingdom','Ultimate console gaming experience with PS5, Xbox Series X, and Nintendo Switch. Private gaming pods available for groups.','Surat','Vesu','{"FIFA 24","GTA V","Spider-Man 2"}'::text[],30,24900,'PLAYSTATION'),
    ('VR World Hub','vr-world-hub','Immersive VR gaming with Meta Quest 3, Valve Index, and full-body tracking. Experience gaming like never before.','Surat','Athwa','{"Beat Saber","Half-Life Alyx","VR Chat"}'::text[],15,39900,'VR'),
    ('Retro Gaming Lounge','retro-gaming-lounge','Nostalgic gaming with classic consoles - NES, SNES, N64, Sega Genesis, and arcade machines.','Surat','Ring Road','{"Mario","Sonic","Street Fighter"}'::text[],20,14900,'GENERAL'),
    ('Racing Simulator Arena','racing-simulator-arena','Professional racing simulators with force feedback wheels, triple monitor setups, and motion platforms.','Surat','Piplod','{"F1 24","Assetto Corsa","iRacing"}'::text[],10,49900,'RACING_SIMULATOR'),
    ('Mobile Gaming Arena','mobile-gaming-arena','High-performance mobile gaming with gaming phones, triggers, and cooling systems. Perfect for BGMI and Free Fire tournaments.','Surat','Varachha','{"BGMI","Free Fire","COD Mobile"}'::text[],50,9900,'GENERAL')
), inserted_organizations as (
  insert into public.organizations(name,slug,created_by)
  select name,slug||'-legacy-org',null from legacy
  on conflict(slug) do update set name=excluded.name
  returning id,slug
), venues as (
  insert into public.venues(organization_id,name,slug,description,city,address_line,status,approval_status)
  select o.id,l.name,l.slug,l.description,l.city,l.address_line,'PUBLISHED','APPROVED'
  from legacy l join inserted_organizations o on o.slug=l.slug||'-legacy-org'
  on conflict(slug) do nothing
  returning id,slug
), all_venues as (
  select id,slug from venues
  union all
  select v.id,v.slug from public.venues v join legacy l on l.slug=v.slug where not exists(select 1 from venues nv where nv.id=v.id)
), legacy_venue_details as (
  select v.id as venue_id,l.* from all_venues v join legacy l on l.slug=v.slug
)
insert into public.venue_operating_hours(venue_id,weekday,is_closed,opens_at,closes_at)
select venue_id,days.weekday,false,'10:00'::time,'22:00'::time from legacy_venue_details cross join generate_series(0,6) as days(weekday)
on conflict(venue_id,weekday) do nothing;

with legacy(slug,game_titles,seat_count,hourly_rate_minor,category,amenities) as (
  values
    ('cyber-arena-pro','{"Valorant","CS2","Apex Legends"}'::text[],40,29900,'PC','{"RTX 4090","240Hz Monitor","Fiber Internet","AC","Snacks Bar"}'::text[]),
    ('console-kingdom','{"FIFA 24","GTA V","Spider-Man 2"}'::text[],30,24900,'PLAYSTATION','{"PS5","Xbox Series X","4K TV","Surround Sound","Private Pods"}'::text[]),
    ('vr-world-hub','{"Beat Saber","Half-Life Alyx","VR Chat"}'::text[],15,39900,'VR','{"Meta Quest 3","Valve Index","Full Body Tracking","Large Play Area"}'::text[]),
    ('retro-gaming-lounge','{"Mario","Sonic","Street Fighter"}'::text[],20,14900,'GENERAL','{"Arcade Machines","Classic Consoles","Lounge Area","Themed Decor"}'::text[]),
    ('racing-simulator-arena','{"F1 24","Assetto Corsa","iRacing"}'::text[],10,49900,'RACING_SIMULATOR','{"Motion Platform","Force Feedback","Triple Monitors","Racing Seats"}'::text[]),
    ('mobile-gaming-arena','{"BGMI","Free Fire","COD Mobile"}'::text[],50,9900,'GENERAL','{"Gaming Phones","Triggers","Cooling Pads","High-Speed WiFi"}'::text[])
), details as (
  select v.id as venue_id,l.* from legacy l join public.venues v on v.slug=l.slug
)
insert into public.gaming_stations(venue_id,name,station_code,category,description,hourly_rate_minor)
select d.venue_id, 'Station '||n, 'LEGACY-'||lpad(n::text,3,'0'),d.category,'Imported from the previous Tracklyn game zone list.',d.hourly_rate_minor
from details d cross join lateral generate_series(1,d.seat_count) n
where not exists (select 1 from public.gaming_stations existing where existing.venue_id=d.venue_id)
on conflict(venue_id,station_code) do nothing;

with legacy(slug,amenities) as (
  values
    ('cyber-arena-pro','{"RTX 4090","240Hz Monitor","Fiber Internet","AC","Snacks Bar"}'::text[]),
    ('console-kingdom','{"PS5","Xbox Series X","4K TV","Surround Sound","Private Pods"}'::text[]),
    ('vr-world-hub','{"Meta Quest 3","Valve Index","Full Body Tracking","Large Play Area"}'::text[]),
    ('retro-gaming-lounge','{"Arcade Machines","Classic Consoles","Lounge Area","Themed Decor"}'::text[]),
    ('racing-simulator-arena','{"Motion Platform","Force Feedback","Triple Monitors","Racing Seats"}'::text[]),
    ('mobile-gaming-arena','{"Gaming Phones","Triggers","Cooling Pads","High-Speed WiFi"}'::text[])
)
insert into public.venue_facilities(venue_id,facility)
select v.id,facility from legacy l join public.venues v on v.slug=l.slug cross join lateral unnest(l.amenities) facility
on conflict(venue_id,facility) do nothing;
