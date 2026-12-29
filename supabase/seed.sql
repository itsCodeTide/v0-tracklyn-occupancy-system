-- Tracklyn v3 Development Seed Script
-- Run this SECOND in Supabase SQL Editor, AFTER running FULL_SETUP_SQL_EDITOR.sql
-- AND after creating at least one user account (Email/Password or Google OAuth) and promoting it to SUPER_ADMIN.
-- Safe to re-run multiple times (fully idempotent with ON CONFLICT).

do $$
declare
  v_admin_id uuid;
  v_org_id uuid;
  v_gz1_id uuid;
  v_gz2_id uuid;
  v_cafe_venue_id uuid;
  v_legacy_cafe_id uuid;
begin
  -- Verify core tables exist first so the error message is crystal clear.
  if to_regclass('public.profiles') is null
     or to_regclass('public.venues') is null
     or to_regclass('public.events') is null
     or to_regclass('public.tournaments') is null then
    raise exception 'Required Tracklyn tables do not exist yet. Run supabase/FULL_SETUP_SQL_EDITOR.sql FIRST in Supabase SQL Editor.';
  end if;

  select id into v_admin_id
  from public.profiles
  where role = 'SUPER_ADMIN' and account_status = 'ACTIVE'
  order by created_at asc
  limit 1;

  if v_admin_id is null then
    raise exception E'No active SUPER_ADMIN found in public.profiles.\n1. Sign up once in the app (or add a user in Supabase Auth -> Users).\n2. Promote that user by running:\n   UPDATE public.profiles SET role = ''SUPER_ADMIN'', account_status = ''ACTIVE'' WHERE lower(email) = lower(''YOUR_EMAIL'');\n3. Then re-run supabase/seed.sql.';
  end if;

  -- Partner Organization
  insert into public.organizations (
    name, slug, description, contact_email, contact_phone, city,
    status, created_by, approved_by, approved_at
  )
  values (
    'Tracklyn Flagship Arenas',
    'tracklyn-flagship-arenas',
    'Flagship gaming zones and esports cafes powered by Tracklyn.',
    'ops@tracklyn.in',
    '+91 98765 01000',
    'Surat',
    'ACTIVE',
    v_admin_id,
    v_admin_id,
    now()
  )
  on conflict (slug) do update set
    status = 'ACTIVE',
    approved_by = excluded.approved_by,
    approved_at = coalesce(public.organizations.approved_at, excluded.approved_at)
  returning id into v_org_id;

  insert into public.organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_admin_id, 'OWNER', 'ACTIVE')
  on conflict (organization_id, user_id) do nothing;

  -- Gamezone 1: Cyber Arena Pro
  insert into public.venues (
    organization_id, venue_type, name, slug, description, address_line, city, state, postal_code,
    contact_email, contact_phone, status, approval_status, is_featured, game_titles,
    capacity, current_occupancy, occupancy_source, base_hourly_rate_minor, cover_image_url
  ) values (
    v_org_id, 'GAMEZONE', 'Cyber Arena Pro', 'cyber-arena-pro',
    'Premium competitive PC gaming arena featuring RTX 4090 rigs, 240Hz displays, and tournament booths.',
    'Gaurav Path, Adajan', 'Surat', 'Gujarat', '395009',
    'adajan@tracklyn.in', '+91 98765 01001', 'PUBLISHED', 'APPROVED', true,
    array['Valorant', 'CS2', 'Apex Legends', 'Dota 2'],
    20, 6, 'ESTIMATED_FROM_BOOKINGS', 29900,
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200'
  )
  on conflict (slug) do update set
    status = 'PUBLISHED',
    approval_status = 'APPROVED',
    is_featured = true,
    cover_image_url = excluded.cover_image_url
  returning id into v_gz1_id;

  insert into public.gamezones (venue_id, max_capacity, equipment_summary, booking_duration_minutes, slot_interval_minutes, min_price_minor)
  values (v_gz1_id, 20, 'RTX 4090 PCs, 240Hz monitors, mechanical keyboards, fiber internet', 60, 60, 29900)
  on conflict (venue_id) do nothing;

  insert into public.venue_operating_hours (venue_id, weekday, opens_at, closes_at, is_closed)
  select v_gz1_id, d::smallint, '10:00'::time, '23:00'::time, false from generate_series(0, 6) as d
  on conflict (venue_id, weekday) do nothing;

  insert into public.venue_facilities (venue_id, facility)
  select v_gz1_id, f from unnest(array['RTX 4090', '240Hz Monitors', 'Fiber Internet', 'AC', 'Parking', 'Snacks Bar']) as f
  on conflict (venue_id, facility) do nothing;

  insert into public.gaming_stations (venue_id, name, station_code, category, hourly_rate_minor, hardware_specs, status)
  select v_gz1_id, 'Pro Rig ' || i, 'PC-' || lpad(i::text, 2, '0'), 'PC', 29900,
         '{"gpu":"RTX 4090","monitor":"240Hz IPS","ram":"32GB DDR5"}'::jsonb, 'AVAILABLE'
  from generate_series(1, 8) as i
  on conflict (venue_id, station_code) do nothing;

  -- Gamezone 2: Console Kingdom
  insert into public.venues (
    organization_id, venue_type, name, slug, description, address_line, city, state, postal_code,
    contact_email, contact_phone, status, approval_status, is_featured, game_titles,
    capacity, current_occupancy, occupancy_source, base_hourly_rate_minor, cover_image_url
  ) values (
    v_org_id, 'GAMEZONE', 'Console Kingdom', 'console-kingdom',
    'Private PS5 and Xbox Series X lounge pods designed for squads and party sessions.',
    'VIP Road, Vesu', 'Surat', 'Gujarat', '395007',
    'vesu@tracklyn.in', '+91 98765 01002', 'PUBLISHED', 'APPROVED', true,
    array['EA FC 25', 'Spider-Man 2', 'Mortal Kombat 1', 'GTA V'],
    12, 4, 'ESTIMATED_FROM_BOOKINGS', 24900,
    'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=1200'
  )
  on conflict (slug) do update set
    status = 'PUBLISHED',
    approval_status = 'APPROVED',
    is_featured = true,
    cover_image_url = excluded.cover_image_url
  returning id into v_gz2_id;

  insert into public.gamezones (venue_id, max_capacity, equipment_summary, booking_duration_minutes, slot_interval_minutes, min_price_minor)
  values (v_gz2_id, 12, 'PS5, Xbox Series X, 4K OLED TVs, Dolby Atmos soundbars', 60, 60, 24900)
  on conflict (venue_id) do nothing;

  insert into public.venue_operating_hours (venue_id, weekday, opens_at, closes_at, is_closed)
  select v_gz2_id, d::smallint, '11:00'::time, '23:00'::time, false from generate_series(0, 6) as d
  on conflict (venue_id, weekday) do nothing;

  insert into public.venue_facilities (venue_id, facility)
  select v_gz2_id, f from unnest(array['PS5', 'Xbox Series X', '4K OLED TV', 'Surround Sound', 'Private Pods']) as f
  on conflict (venue_id, facility) do nothing;

  insert into public.gaming_stations (venue_id, name, station_code, category, hourly_rate_minor, hardware_specs, status)
  select v_gz2_id, 'PS5 Pod ' || i, 'PS5-' || lpad(i::text, 2, '0'), 'PLAYSTATION', 24900,
         '{"console":"PS5","display":"65-inch 4K OLED","controllers":4}'::jsonb, 'AVAILABLE'
  from generate_series(1, 4) as i
  on conflict (venue_id, station_code) do nothing;

  -- Legacy Verified Cafe + Menu Items (for /cafe)
  insert into public.cafes (
    name, slug, owner_name, owner_email, contact_phone, address_line, city,
    description, verification_status, status, verified_by, verified_at, created_by
  ) values (
    'Byte & Brew Cafe', 'byte-and-brew-cafe', 'Tracklyn Cafe Team', 'cafe@tracklyn.in',
    '+91 98765 01003', 'Parle Point, Athwa', 'Surat',
    'Artisanal coffee meets high-FPS esports PCs and console booths in the heart of Athwa.',
    'VERIFIED', 'PUBLISHED', v_admin_id, now(), v_admin_id
  )
  on conflict (slug) do update set
    verification_status = 'VERIFIED',
    status = 'PUBLISHED'
  returning id into v_legacy_cafe_id;

  insert into public.cafe_menu_items (cafe_id, name, description, category, price_minor, is_available)
  select v_legacy_cafe_id, m.name, m.description, m.category, m.price_minor, true
  from (values
    ('Cold Brew Nitro', 'Smooth 18-hour cold brew coffee served over ice.', 'beverages', 19900),
    ('Loaded Nachos Bowl', 'Crisp tortilla chips topped with cheddar, salsa, and jalapenos.', 'snacks', 24900),
    ('Clutch Combo', 'Crispy peri-peri fries + cheesy burger + iced cola.', 'combos', 39900),
    ('Paneer Tikka Wrap', 'Grilled cottage cheese wrap with mint mayo.', 'meals', 27900)
  ) as m(name, description, category, price_minor)
  where not exists (
    select 1 from public.cafe_menu_items existing
    where existing.cafe_id = v_legacy_cafe_id and existing.name = m.name
  );

  -- Gaming Cafe Venue (for /cafes)
  insert into public.venues (
    organization_id, venue_type, name, slug, description, address_line, city, state, postal_code,
    contact_email, contact_phone, status, approval_status, is_featured, game_titles,
    capacity, current_occupancy, occupancy_source, base_hourly_rate_minor, cover_image_url
  ) values (
    v_org_id, 'GAMING_CAFE', 'Byte & Brew Cafe', 'byte-and-brew-cafe',
    'Artisanal coffee meets high-FPS esports PCs and console booths in the heart of Athwa.',
    'Parle Point, Athwa', 'Surat', 'Gujarat', '395007',
    'cafe@tracklyn.in', '+91 98765 01003', 'PUBLISHED', 'APPROVED', true,
    array['Valorant', 'League of Legends', 'Tekken 8'],
    24, 9, 'ESTIMATED_FROM_BOOKINGS', 19900,
    'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1200'
  )
  on conflict (slug) do update set
    status = 'PUBLISHED',
    approval_status = 'APPROVED',
    is_featured = true,
    cover_image_url = excluded.cover_image_url
  returning id into v_cafe_venue_id;

  insert into public.gaming_cafes (
    venue_id, legacy_cafe_id, pc_specs, console_availability, station_count,
    food_beverage_enabled, hourly_rate_minor, services, reservation_limit
  )
  values (
    v_cafe_venue_id,
    v_legacy_cafe_id,
    '{"cpu":"Ryzen 7 7800X3D","gpu":"RTX 4070 Ti","ram":"32GB","monitor":"240Hz"}'::jsonb,
    '{"ps5":4,"xbox":2,"switch":2}'::jsonb,
    24, true, 19900,
    array['Specialty Coffee', 'Snacks Bar', 'High-Speed WiFi', 'Bootcamp Room'],
    16
  )
  on conflict (venue_id) do nothing;

  insert into public.venue_operating_hours (venue_id, weekday, opens_at, closes_at, is_closed)
  select v_cafe_venue_id, d::smallint, '09:00'::time, '23:30'::time, false from generate_series(0, 6) as d
  on conflict (venue_id, weekday) do nothing;

  -- Upcoming Event
  insert into public.events (
    organization_id, venue_id, title, slug, description, category, location,
    starts_at, ends_at, registration_deadline, ticket_price_minor, max_attendees,
    poster_url, organizer_name, is_featured, status, created_by
  ) values (
    v_org_id, v_gz1_id, 'Tracklyn LAN Night', 'tracklyn-lan-night',
    'An all-night community LAN party featuring casual brackets, giveaways, and live casting.',
    'Meetup', 'Cyber Arena Pro, Adajan, Surat',
    now() + interval '14 days', now() + interval '14 days 6 hours', now() + interval '13 days',
    29900, 60, 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200',
    'Tracklyn Community', true, 'PUBLISHED', v_admin_id
  )
  on conflict (slug) do nothing;

  -- Upcoming Tournament
  insert into public.tournaments (
    organization_id, venue_id, title, slug, game_type, format, description, rules, location,
    starts_at, registration_deadline, total_slots, entry_fee_minor, prize_pool_minor, team_size,
    image_url, featured, status, created_by
  ) values (
    v_org_id, v_gz1_id, 'Surat Valorant Open', 'surat-valorant-open', 'Valorant', 'SINGLE_ELIMINATION',
    'Competitive 5v5 LAN tournament hosted at Cyber Arena Pro with live production.',
    E'Standard VCT ruleset.\nBo1 group stage, Bo3 finals.\nPlayers may bring personal peripherals.',
    'Cyber Arena Pro, Surat',
    now() + interval '21 days', now() + interval '18 days', 16, 150000, 10000000, 5,
    'https://images.unsplash.com/photo-1542751110-97427bbecf20?w=1200', true, 'PUBLISHED', v_admin_id
  )
  on conflict (slug) do nothing;

  raise notice 'Tracklyn v3 seed data applied successfully (2 gamezones, 1 gaming cafe + 4 menu items, 1 event, 1 tournament).';
end $$;
