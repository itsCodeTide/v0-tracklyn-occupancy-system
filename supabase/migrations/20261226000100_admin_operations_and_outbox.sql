-- Server-side admin seat management and reliable Kafka event delivery.
create table public.integration_outbox (
  id uuid primary key default extensions.gen_random_uuid(),
  event_type text not null check (char_length(event_type) between 1 and 120),
  entity_id text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object'),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  delivered_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 1000),
  created_at timestamptz not null default now()
);
create index integration_outbox_pending_idx on public.integration_outbox(available_at,created_at)
  where delivered_at is null;
alter table public.integration_outbox enable row level security;
revoke all on table public.integration_outbox from anon,authenticated;

create function public.admin_create_booking(
  p_customer_id uuid,
  p_station_id uuid,
  p_start timestamptz,
  p_end timestamptz
) returns table(booking_id uuid,booking_reference text,amount_minor bigint)
language plpgsql security definer set search_path=pg_catalog,public,extensions as $$
declare
  s public.gaming_stations%rowtype;
  v public.venues%rowtype;
  customer_row public.profiles%rowtype;
  local_start timestamp;
  local_end timestamp;
  minutes integer;
  total bigint;
  created_booking public.bookings%rowtype;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required' using errcode='42501'; end if;
  if p_customer_id is null or p_station_id is null or p_start is null or p_end is null
     or p_start<=now() or p_end<=p_start then
    raise exception 'Invalid admin booking request' using errcode='22023';
  end if;
  select * into customer_row from public.profiles where id=p_customer_id and account_status='ACTIVE';
  if not found then raise exception 'Active customer was not found' using errcode='P0002'; end if;
  select * into s from public.gaming_stations where id=p_station_id for update;
  if not found or s.status<>'AVAILABLE' then raise exception 'Seat is unavailable' using errcode='P0002'; end if;
  select * into v from public.venues where id=s.venue_id and status='PUBLISHED' and approval_status='APPROVED';
  if not found then raise exception 'Venue is not published and approved' using errcode='P0002'; end if;
  minutes:=floor(extract(epoch from (p_end-p_start))/60)::integer;
  if minutes%30<>0 or minutes<s.min_duration_minutes or minutes>s.max_duration_minutes then
    raise exception 'Duration is outside seat limits' using errcode='22023';
  end if;
  local_start:=p_start at time zone v.timezone;
  local_end:=p_end at time zone v.timezone;
  if local_start::date<>local_end::date then raise exception 'Booking must end on its local start date' using errcode='22023'; end if;
  if not exists(select 1 from public.venue_operating_hours h where h.venue_id=v.id
      and h.weekday=extract(dow from local_start)::smallint and not h.is_closed
      and h.opens_at<=local_start::time and h.closes_at>=local_end::time) then
    raise exception 'Venue is closed at that time' using errcode='22023';
  end if;
  total:=ceil((s.hourly_rate_minor::numeric*minutes)/60)::bigint;
  insert into public.bookings(customer_id,venue_id,station_id,starts_at,ends_at,status,payment_status,
    hourly_rate_snapshot_minor,total_amount_minor,idempotency_key,customer_name_snapshot,customer_email_snapshot)
  values(customer_row.id,v.id,s.id,p_start,p_end,'CONFIRMED','PENDING',s.hourly_rate_minor,total,
    'ADMIN_'||upper(replace(extensions.gen_random_uuid()::text,'-','')),
    customer_row.full_name,customer_row.email)
  returning * into created_booking;
  return query select created_booking.id,created_booking.reference,created_booking.total_amount_minor;
exception when exclusion_violation then
  raise exception 'Seat was just reserved for an overlapping time' using errcode='23P01';
end $$;
revoke all on function public.admin_create_booking(uuid,uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.admin_create_booking(uuid,uuid,timestamptz,timestamptz) to service_role;
comment on function public.admin_create_booking(uuid,uuid,timestamptz,timestamptz) is
  'Creates an audited, unpaid admin reservation after server authorization. It never marks a payment as captured.';
