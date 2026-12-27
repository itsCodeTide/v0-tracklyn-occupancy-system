-- Atomic customer seat holds shared across every signed-in and anonymous client.
create table public.app_booking_seats (
  item_type text not null check(item_type in ('gamingzone','tournament','event','cafe')),
  item_id text not null check(char_length(item_id) between 1 and 200),
  booking_date date not null,
  booking_time text not null,
  seat_id text not null check(char_length(seat_id) between 1 and 40),
  booking_id uuid not null references public.app_bookings(id) on delete cascade,
  status text not null check(status in ('HELD','BOOKED')),
  hold_expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key(item_type,item_id,booking_date,booking_time,seat_id),
  unique(booking_id,seat_id),
  check((status='HELD' and hold_expires_at is not null) or (status='BOOKED' and hold_expires_at is null))
);
create index app_booking_seats_booking_idx on public.app_booking_seats(booking_id);
alter table public.app_booking_seats enable row level security;
create policy app_booking_seats_public_read on public.app_booking_seats for select to anon,authenticated using(true);
revoke all on public.app_booking_seats from anon,authenticated;
grant select(item_type,item_id,booking_date,booking_time,seat_id,status,hold_expires_at,created_at)
  on public.app_booking_seats to anon,authenticated;

create view public.app_active_booking_seats with(security_invoker=true) as
  select item_type,item_id,booking_date,booking_time,seat_id,status,hold_expires_at
  from public.app_booking_seats where status='BOOKED' or hold_expires_at>now();
grant select on public.app_active_booking_seats to anon,authenticated;

create function public.sync_app_booking_seats() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare expected_count integer; actual_count integer; reservation_status text; expiry timestamptz;
begin
  if new.booking_status='pending' and new.payment_status='pending' then
    reservation_status:='HELD'; expiry:=now()+interval '10 minutes';
  elsif new.booking_status in ('confirmed','completed') and new.payment_status='paid' then
    reservation_status:='BOOKED'; expiry:=null;
  else
    delete from public.app_booking_seats where booking_id=new.id;
    return new;
  end if;
  expected_count:=jsonb_array_length(coalesce(new.selected_seats,'[]'::jsonb));
  if exists(select 1 from jsonb_array_elements(coalesce(new.selected_seats,'[]'::jsonb)) seats(value)
      group by value->>'id' having count(*)>1)
     or exists(select 1 from jsonb_array_elements(coalesce(new.selected_seats,'[]'::jsonb)) seats(value)
      where nullif(value->>'id','') is null) then
    raise exception 'Selected seats are invalid.' using errcode='22023';
  end if;
  if expected_count=0 then
    delete from public.app_booking_seats where booking_id=new.id;
    return new;
  end if;

  delete from public.app_booking_seats where item_type=new.item_type and item_id=new.item_id
    and booking_date=new.booking_date and booking_time=new.booking_time
    and status='HELD' and hold_expires_at<=now();
  insert into public.app_booking_seats as existing(item_type,item_id,booking_date,booking_time,seat_id,booking_id,status,hold_expires_at)
    select new.item_type,new.item_id,new.booking_date,new.booking_time,value->>'id',new.id,reservation_status,expiry
    from jsonb_array_elements(coalesce(new.selected_seats,'[]'::jsonb)) seats(value)
    on conflict(item_type,item_id,booking_date,booking_time,seat_id) do update
      set status=excluded.status,hold_expires_at=excluded.hold_expires_at
      where existing.booking_id=excluded.booking_id;
  select count(*) into actual_count from public.app_booking_seats where booking_id=new.id;
  if actual_count<>expected_count then
    raise exception 'One or more selected seats were just reserved by another customer.' using errcode='23505';
  end if;
  return new;
end $$;
revoke all on function public.sync_app_booking_seats() from public,anon,authenticated;
create trigger app_bookings_sync_seats after insert or update of booking_status,payment_status,selected_seats,item_type,item_id,booking_date,booking_time
  on public.app_bookings for each row execute function public.sync_app_booking_seats();

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(
    select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='app_booking_seats'
  ) then
    alter publication supabase_realtime add table public.app_booking_seats;
  end if;
end $$;

comment on table public.app_booking_seats is 'Unique seat key per item, date, and time. Pending bookings hold seats for ten minutes.';
