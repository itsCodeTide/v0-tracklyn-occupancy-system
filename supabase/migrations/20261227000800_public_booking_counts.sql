create view public.app_public_booking_counts as
select item_type,item_id,sum(quantity)::bigint as booked_quantity
from public.app_bookings
where (booking_status='confirmed' and payment_status='paid')
   or (booking_status='pending' and payment_status='pending' and created_at>now()-interval '10 minutes')
group by item_type,item_id;
grant select on public.app_public_booking_counts to anon,authenticated;
comment on view public.app_public_booking_counts is 'Public aggregate occupancy only; customer identities and booking details stay private.';

create function public.guard_app_catalog_capacity() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare capacity integer; booked bigint;
begin
  if new.item_type='event' then
    perform pg_advisory_xact_lock(hashtextextended('event:'||new.item_id,0));
    select total_seats into capacity from public.events where slug=new.item_id and status='PUBLISHED';
  elsif new.item_type='tournament' then
    perform pg_advisory_xact_lock(hashtextextended('tournament:'||new.item_id,0));
    select total_slots into capacity from public.tournaments where slug=new.item_id and status='PUBLISHED';
  else
    return new;
  end if;
  if capacity is null then raise exception 'This catalog item is not available for booking.' using errcode='23514'; end if;
  select coalesce(sum(quantity),0) into booked from public.app_bookings
    where item_type=new.item_type and item_id=new.item_id and id<>new.id
      and ((booking_status='confirmed' and payment_status='paid')
        or (booking_status='pending' and payment_status='pending' and created_at>now()-interval '10 minutes'));
  if booked+new.quantity>capacity then raise exception 'No capacity remains for this item.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function public.guard_app_catalog_capacity() from public,anon,authenticated;
create trigger app_bookings_catalog_capacity before insert on public.app_bookings
  for each row execute function public.guard_app_catalog_capacity();
