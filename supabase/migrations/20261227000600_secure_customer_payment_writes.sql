-- Browser clients can create pending holds and cancel their own bookings only.
revoke update on public.app_bookings from authenticated;
grant update(booking_status) on public.app_bookings to authenticated;
drop policy if exists app_bookings_owner_insert on public.app_bookings;
create policy app_bookings_owner_insert on public.app_bookings for insert to authenticated
  with check(user_id=auth.uid() and booking_status='pending' and payment_status='pending');

create function public.guard_customer_booking_update() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
begin
  if auth.role()='service_role' then return new; end if;
  if auth.uid() is null or old.user_id<>auth.uid() or new.user_id<>old.user_id then
    raise exception 'Booking owner required.' using errcode='42501';
  end if;
  if old.booking_status not in ('pending','confirmed') or new.booking_status<>'cancelled'
     or new.payment_status is distinct from old.payment_status
     or new.payment_method is distinct from old.payment_method
     or new.transaction_ref is distinct from old.transaction_ref
     or new.provider_order_id is distinct from old.provider_order_id
     or new.item_type is distinct from old.item_type or new.item_id is distinct from old.item_id
     or new.booking_date is distinct from old.booking_date or new.booking_time is distinct from old.booking_time
     or new.selected_seats is distinct from old.selected_seats or new.quantity is distinct from old.quantity
     or new.total_price_minor is distinct from old.total_price_minor or new.title is distinct from old.title
     or new.image is distinct from old.image or new.location is distinct from old.location then
    raise exception 'Customers may only cancel their own active booking.' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function public.guard_customer_booking_update() from public,anon,authenticated;
create trigger app_bookings_guard_customer_update before update on public.app_bookings
  for each row execute function public.guard_customer_booking_update();

revoke insert,update,delete on public.app_payments from anon,authenticated;
grant select on public.app_payments to authenticated;
create unique index if not exists app_payments_provider_order_unique
  on public.app_payments(provider_order_id) where provider_order_id is not null;
create unique index if not exists app_payments_transaction_unique
  on public.app_payments(transaction_ref) where transaction_ref is not null;

create function public.confirm_app_booking_payment(
  p_booking_id uuid,
  p_user_id uuid,
  p_provider text,
  p_payment_method text,
  p_transaction_ref text,
  p_provider_order_id text,
  p_amount_minor bigint
) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare b public.app_bookings%rowtype; payment_id uuid;
begin
  if auth.role()<>'service_role' then raise exception 'Server authorization required.' using errcode='42501'; end if;
  if p_provider not in ('razorpay','demo') or p_payment_method not in ('gpay','upi','qr','phonepe','paytm','card','netbanking','wallet')
     or p_transaction_ref is null or char_length(p_transaction_ref) not between 1 and 200 then
    raise exception 'Payment details are invalid.' using errcode='22023';
  end if;
  select * into b from public.app_bookings where id=p_booking_id and user_id=p_user_id for update;
  if not found then raise exception 'Booking was not found.' using errcode='P0002'; end if;
  if b.payment_status='paid' then
    select id into payment_id from public.app_payments where booking_id=b.id and transaction_ref=p_transaction_ref;
    if payment_id is not null then return payment_id; end if;
    raise exception 'Booking has already been paid.' using errcode='23505';
  end if;
  if b.booking_status<>'pending' or b.payment_status<>'pending' then
    raise exception 'Booking is no longer awaiting payment.' using errcode='23514';
  end if;
  if b.total_price_minor<>p_amount_minor then raise exception 'Payment amount does not match the booking.' using errcode='23514'; end if;
  if p_provider='razorpay' and (p_provider_order_id is null or b.provider_order_id is distinct from p_provider_order_id) then
    raise exception 'Razorpay order does not match the booking.' using errcode='23514';
  end if;
  update public.app_bookings set booking_status='confirmed',payment_status='paid',payment_method=p_payment_method,
    transaction_ref=p_transaction_ref,provider_order_id=coalesce(p_provider_order_id,provider_order_id)
    where id=b.id;
  insert into public.app_payments(user_id,booking_id,amount_minor,payment_method,payment_status,transaction_ref,provider_order_id,provider_name)
    values(b.user_id,b.id,b.total_price_minor,p_payment_method,'success',p_transaction_ref,p_provider_order_id,p_provider)
    returning id into payment_id;
  return payment_id;
end $$;
revoke all on function public.confirm_app_booking_payment(uuid,uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.confirm_app_booking_payment(uuid,uuid,text,text,text,text,bigint) to service_role;
