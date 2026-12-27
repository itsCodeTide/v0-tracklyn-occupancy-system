# Supabase database setup

## Apply all migrations

The migration files in `supabase/migrations` create Auth-linked profiles, organizations, venues, operating hours, gaming stations/seats, venue game lists and facilities, bookings, multi-seat booking groups, payment records, idempotent Razorpay webhook reconciliation, reviews, notifications, audit history, the admin reservation function, integration outbox, cafe verification, cafe photos, cafe menus, cafe visit reservations, and admin-managed tournaments. There are no seeded venue, seat, user, booking, or cafe rows. Seat availability is time-dependent, and the database rejects overlapping reservations for the same station.

From the repository root:

```bash
npx supabase login
npx supabase link --project-ref xurkwkotxfnaoptshwpe
npx supabase db push
```

The CLI may ask for the database password from Supabase Project Settings > Database. Do not put that password in the repository or Vercel environment variables. Review migrations before applying to a project with existing tables or data. Existing Auth users get profile and preference rows through the backfill; future signups get them from the Auth trigger.

## Data access rules

- Customers can read and update their own permitted profile fields. Browser updates cannot change role or account status.
- Public users can read approved and published game zones and configured stations. Venue owners/staff use organization membership for venue operations.
- Customers can read only their own bookings. The admin UI uses a server-only Supabase key after verifying an active `SUPER_ADMIN` Auth profile.
- Browser clients have no direct write access to bookings, payments, refunds, sessions, payment webhook events, audit logs, or the integration outbox.
- `create_booking_hold` and `create_booking_group_hold` check the authenticated customer, venue approval, opening hours, station state, duration, and server-side price. Holds expire after ten minutes. A GiST exclusion constraint prevents overlap, and the multi-seat function serializes duplicate requests by idempotency key.
- `admin_create_booking` is service-only. It creates an admin reservation with payment status `PENDING`; it cannot fabricate a captured payment.
- Razorpay payment/order functions are service-only. The app checks the provider signature and captured order before confirming a booking. The signed `/api/payments/webhook` endpoint reconciles authorized, failed, and captured events idempotently. If capture arrives after a seat hold expires, the booking enters `REFUND_PENDING`; an operator must complete the refund in Razorpay and update the refund record.
- The payment table stores provider references and integer minor-unit amounts only. Never store card numbers, CVV, bank passwords, or provider secrets.
- Kafka events are recorded in the service-only outbox before delivery. Redis is used for admin request limits when configured.
- Cafe public reads expose only verified and published cafe details. Owner contact columns are not granted to public roles. Customers can read only their own saved cafe reservations.

The registered venue and seat management, customer gaming-zone booking, cafe directory, cafe visit reservation screens, and tournament publishing use these tables. Tournament publishing is persisted, but tournament signup and entry-fee collection are not enabled. Other profile/preferences, events, notifications, and legacy browser-only flows may still use local app state; this migration does not automatically import old browser-local data.
