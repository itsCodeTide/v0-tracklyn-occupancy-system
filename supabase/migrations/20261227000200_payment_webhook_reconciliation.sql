-- One customer checkout can contain several seats while preserving one payment.
create table public.booking_groups (
  id uuid primary key default extensions.gen_random_uuid(),
  reference text not null unique default ('TRK-' || upper(substr(replace(extensions.gen_random_uuid()::text,'-',''),1,12))),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  venue_id uuid not null references public.venues(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'PENDING_PAYMENT' check (status in ('PENDING_PAYMENT','CONFIRMED','CANCELLED','EXPIRED','REFUND_PENDING','REFUNDED')),
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING','PAID','FAILED','REFUND_PENDING','REFUNDED')),
  total_amount_minor bigint not null check (total_amount_minor >= 0),
  hold_expires_at timestamptz,
  idempotency_key text not null check (idempotency_key ~ '^[A-Za-z0-9_-]{8,128}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at < ends_at),
  unique (customer_id,idempotency_key)
);
create index booking_groups_customer_idx on public.booking_groups(customer_id,created_at desc);
alter table public.bookings add column booking_group_id uuid references public.booking_groups(id) on delete restrict;
alter table public.payments add column booking_group_id uuid references public.booking_groups(id) on delete restrict;
alter table public.payments add column checkout_idempotency_key text unique;
create index bookings_group_idx on public.bookings(booking_group_id) where booking_group_id is not null;
create index payments_group_idx on public.payments(booking_group_id) where booking_group_id is not null;
alter table public.booking_groups enable row level security;
create policy booking_groups_customer_select on public.booking_groups for select to authenticated using(customer_id=auth.uid());
grant select on public.booking_groups to authenticated;

-- Idempotent payment state transitions shared by checkout verification and webhooks.
create or replace function public.record_razorpay_payment_event(
  p_order text,
  p_payment text,
  p_amount bigint,
  p_payment_status text,
  p_event text,
  p_sha256 text,
  p_failure_code text default null
) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  event_row uuid;
  payment_row public.payments%rowtype;
  booking_row public.bookings%rowtype;
  group_row public.booking_groups%rowtype;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required' using errcode='42501'; end if;
  if p_order is null or p_order='' or p_payment is null or p_payment='' or p_amount is null or p_amount<0
     or p_payment_status is null or p_payment_status not in ('AUTHORIZED','CAPTURED','FAILED') or p_event is null or p_event=''
     or p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid Razorpay event details' using errcode='22023';
  end if;

  insert into public.payment_webhook_events(provider,provider_event_id,event_type,payload_sha256)
    values('RAZORPAY',p_event,'payment.'||lower(p_payment_status),p_sha256)
    on conflict(provider,provider_event_id) do nothing returning id into event_row;
  if event_row is null then
    select id into event_row from public.payments where provider_order_id=p_order and provider_payment_id=p_payment;
    return event_row;
  end if;

  select * into payment_row from public.payments where provider_order_id=p_order for update;
  if not found or payment_row.amount_minor<>p_amount or payment_row.currency<>'INR'
     or (payment_row.provider_payment_id is not null and payment_row.provider_payment_id<>p_payment) then
    raise exception 'Razorpay event does not match a pending payment' using errcode='23514';
  end if;

  select * into booking_row from public.bookings where id=payment_row.booking_id for update;
  if not found then raise exception 'Payment booking was not found' using errcode='23503'; end if;
  if payment_row.status='CAPTURED' and p_payment_status='CAPTURED' then
    update public.payment_webhook_events set processed_at=now() where id=event_row;
    return payment_row.id;
  end if;
  if payment_row.status='REFUND_PENDING' and p_payment_status='CAPTURED' then
    update public.payment_webhook_events set processed_at=now() where id=event_row;
    return payment_row.id;
  end if;
  if payment_row.booking_group_id is not null then
    select * into group_row from public.booking_groups where id=payment_row.booking_group_id for update;
    if not found then raise exception 'Booking group was not found' using errcode='23503'; end if;
    if group_row.status not in ('PENDING_PAYMENT','CONFIRMED','EXPIRED','REFUND_PENDING') then
      raise exception 'Booking group is not eligible for payment state changes' using errcode='23514';
    end if;
  elsif booking_row.status not in ('PENDING_PAYMENT','CONFIRMED','EXPIRED','REFUND_PENDING') then
    raise exception 'Booking is not eligible for payment state changes' using errcode='23514';
  end if;

  if p_payment_status='FAILED' then
    update public.payments set provider_payment_id=p_payment,status='FAILED',failure_code=left(p_failure_code,100)
      where id=payment_row.id;
  elsif p_payment_status='AUTHORIZED' then
    if payment_row.status<>'CAPTURED' then
      update public.payments set provider_payment_id=p_payment,status='AUTHORIZED' where id=payment_row.id;
    end if;
  else
    if (payment_row.booking_group_id is not null and (group_row.status='EXPIRED' or (group_row.status='PENDING_PAYMENT' and group_row.hold_expires_at<=now())))
       or (payment_row.booking_group_id is null and (booking_row.status='EXPIRED' or (booking_row.status='PENDING_PAYMENT' and booking_row.hold_expires_at<=now()))) then
      if payment_row.booking_group_id is not null then
        update public.booking_groups set status='EXPIRED',payment_status='REFUND_PENDING',hold_expires_at=null where id=group_row.id;
        update public.bookings set status='EXPIRED',payment_status='REFUND_PENDING',hold_expires_at=null where booking_group_id=group_row.id;
      else
        update public.bookings set status='EXPIRED',payment_status='REFUND_PENDING',hold_expires_at=null where id=booking_row.id;
      end if;
      update public.payments set provider_payment_id=p_payment,status='REFUND_PENDING' where id=payment_row.id;
      insert into public.refunds(payment_id,booking_id,amount_minor,status,reason)
      select payment_row.id,booking_row.id,p_amount,'PENDING','Payment was captured after the seat hold expired.'
      where not exists(select 1 from public.refunds where payment_id=payment_row.id and status in ('PENDING','PROCESSED'));
      update public.payment_webhook_events set processed_at=now() where id=event_row;
      return payment_row.id;
    end if;
    update public.payments set provider_payment_id=p_payment,status='CAPTURED',captured_at=coalesce(captured_at,now()),failure_code=null
      where id=payment_row.id;
    if payment_row.booking_group_id is not null then
      update public.booking_groups set status='CONFIRMED',payment_status='PAID',hold_expires_at=null where id=group_row.id and status='PENDING_PAYMENT';
      update public.bookings set status='CONFIRMED',payment_status='PAID',hold_expires_at=null where booking_group_id=group_row.id and status='PENDING_PAYMENT';
    else
      update public.bookings set status='CONFIRMED',payment_status='PAID',hold_expires_at=null where id=booking_row.id and status='PENDING_PAYMENT';
    end if;
  end if;
  update public.payment_webhook_events set processed_at=now() where id=event_row;
  return payment_row.id;
end $$;

revoke all on function public.record_razorpay_payment_event(text,text,bigint,text,text,text,text) from public,anon,authenticated;
grant execute on function public.record_razorpay_payment_event(text,text,bigint,text,text,text,text) to service_role;
comment on function public.record_razorpay_payment_event(text,text,bigint,text,text,text,text) is
  'Idempotently records Razorpay authorized, failed, and captured events. Only captured payments confirm a booking.';

create function public.create_booking_group_hold(p_stations uuid[],p_start timestamptz,p_end timestamptz,p_key text)
returns table(group_id uuid,booking_reference text,amount_minor bigint,expires_at timestamptz)
language plpgsql security definer set search_path=pg_catalog,public,extensions as $$
declare
  v_user uuid:=auth.uid();
  v_group public.booking_groups%rowtype;
  v_station_id uuid;
  v_venue public.venues%rowtype;
  v_minutes integer;
  v_total bigint;
  v_name text;
  v_email text;
  v_count integer;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not exists(select 1 from public.profiles where id=v_user and account_status='ACTIVE') then raise exception 'Active account required' using errcode='42501'; end if;
  if p_stations is null or cardinality(p_stations)<1 or cardinality(p_stations)>8 or p_start is null or p_end is null or p_start<=now() or p_end<=p_start
     or p_key is null or p_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'Invalid multi-seat booking request' using errcode='22023'; end if;
  -- Serialize duplicate submissions even when they select different station rows.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text||':'||p_key,0));
  select count(distinct station_id) into v_count from unnest(p_stations) as seats(station_id);
  if v_count<>cardinality(p_stations) then raise exception 'Duplicate seats were selected' using errcode='22023'; end if;
  select * into v_group from public.booking_groups where customer_id=v_user and idempotency_key=p_key;
  if found then return query select v_group.id,v_group.reference,v_group.total_amount_minor,v_group.hold_expires_at; return; end if;

  -- Lock station rows in a stable order so overlapping multi-seat requests serialize.
  for v_station_id in select seats.station_id from unnest(p_stations) as seats(station_id) order by seats.station_id loop
    perform 1 from public.gaming_stations where id=v_station_id for update;
    if not found then raise exception 'Selected seat was not found' using errcode='P0002'; end if;
  end loop;
  select v.* into v_venue from public.venues v
    where v.id=(select s.venue_id from public.gaming_stations s where s.id=any(p_stations) order by s.venue_id limit 1)
      and v.status='PUBLISHED' and v.approval_status='APPROVED'
      and (select count(distinct s.venue_id) from public.gaming_stations s where s.id=any(p_stations))=1;
  if not found or (select count(*) from public.gaming_stations where id=any(p_stations) and venue_id=v_venue.id and status='AVAILABLE')<>cardinality(p_stations) then
    raise exception 'Seats must be available and belong to one published game zone' using errcode='P0002';
  end if;
  v_minutes:=floor(extract(epoch from (p_end-p_start))/60)::integer;
  if v_minutes%30<>0 or exists(select 1 from public.gaming_stations where id=any(p_stations) and (v_minutes<min_duration_minutes or v_minutes>max_duration_minutes)) then
    raise exception 'Duration is outside selected seat limits' using errcode='22023';
  end if;
  if (p_start at time zone v_venue.timezone)::date<>(p_end at time zone v_venue.timezone)::date or not exists(
    select 1 from public.venue_operating_hours h where h.venue_id=v_venue.id and h.weekday=extract(dow from p_start at time zone v_venue.timezone)::smallint
      and not h.is_closed and h.opens_at<=(p_start at time zone v_venue.timezone)::time and h.closes_at>=(p_end at time zone v_venue.timezone)::time
  ) then raise exception 'Game zone is closed at that time' using errcode='22023'; end if;

  update public.booking_groups set status='EXPIRED',payment_status='FAILED',hold_expires_at=null
    where status='PENDING_PAYMENT' and hold_expires_at<=now() and venue_id=v_venue.id;
  update public.bookings b set status='EXPIRED',payment_status='FAILED',hold_expires_at=null
    where b.status='PENDING_PAYMENT' and b.booking_group_id in (select g.id from public.booking_groups g where g.status='EXPIRED');
  update public.bookings set status='EXPIRED',payment_status='FAILED',hold_expires_at=null
    where station_id=any(p_stations) and status='PENDING_PAYMENT' and hold_expires_at<=now();
  select full_name,email into v_name,v_email from public.profiles where id=v_user;
  if v_email is null or v_email='' then raise exception 'Profile email is required' using errcode='23514'; end if;
  select sum(ceil(s.hourly_rate_minor::numeric*v_minutes/60))::bigint into v_total from public.gaming_stations s where s.id=any(p_stations);
  insert into public.booking_groups(customer_id,venue_id,starts_at,ends_at,total_amount_minor,hold_expires_at,idempotency_key)
    values(v_user,v_venue.id,p_start,p_end,v_total,now()+interval '10 minutes',p_key) returning * into v_group;
  insert into public.bookings(customer_id,venue_id,station_id,booking_group_id,starts_at,ends_at,hourly_rate_snapshot_minor,
    total_amount_minor,hold_expires_at,idempotency_key,customer_name_snapshot,customer_email_snapshot)
  select v_user,v_venue.id,s.id,v_group.id,p_start,p_end,s.hourly_rate_minor,ceil(s.hourly_rate_minor::numeric*v_minutes/60)::bigint,
    v_group.hold_expires_at,left(p_key||'_'||replace(s.id::text,'-',''),128),v_name,v_email
    from public.gaming_stations s where s.id=any(p_stations) order by s.id;
  return query select v_group.id,v_group.reference,v_group.total_amount_minor,v_group.hold_expires_at;
exception when exclusion_violation then
  raise exception 'One or more selected seats were just reserved for an overlapping time' using errcode='23P01';
end $$;

create function public.record_group_razorpay_order(p_group uuid,p_order text,p_amount bigint,p_key text)
returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare g public.booking_groups%rowtype; first_booking uuid; payment_id uuid;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required' using errcode='42501'; end if;
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'Invalid checkout idempotency key' using errcode='22023'; end if;
  select * into g from public.booking_groups where id=p_group for update;
  if not found or g.status<>'PENDING_PAYMENT' or g.hold_expires_at<=now() or g.total_amount_minor<>p_amount then raise exception 'Booking hold expired or amount mismatch' using errcode='23514'; end if;
  select id into first_booking from public.bookings where booking_group_id=g.id order by station_id limit 1;
  if first_booking is null then raise exception 'Booking group has no seats' using errcode='23514'; end if;
  insert into public.payments(booking_id,booking_group_id,customer_id,provider,provider_order_id,amount_minor,status,checkout_idempotency_key)
    values(first_booking,g.id,g.customer_id,'RAZORPAY',p_order,p_amount,'CREATED',p_key) returning id into payment_id;
  return payment_id;
end $$;

revoke all on function public.create_booking_group_hold(uuid[],timestamptz,timestamptz,text) from public,anon;
grant execute on function public.create_booking_group_hold(uuid[],timestamptz,timestamptz,text) to authenticated;
revoke all on function public.record_group_razorpay_order(uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.record_group_razorpay_order(uuid,text,bigint,text) to service_role;
comment on table public.booking_groups is 'One customer time slot containing one or more station bookings and one payment.';
