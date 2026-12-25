# Supabase database setup

## Apply the schema

The migration in `supabase/migrations/20261225000100_core_data_and_bookings.sql` creates user profiles and preferences, organizations and staff membership, venues and opening hours, stations and prices, booking holds, payment records, sessions, reviews, favorites, notifications, and audit history. It enables RLS on every application table and adds a database exclusion constraint that rejects overlapping bookings for one station.

Use the Supabase CLI so migration history is recorded:

```bash
npx supabase login
npx supabase link --project-ref xurkwkotxfnaoptshwpe
npx supabase db push
```

The CLI may ask for the database password from Supabase Project Settings → Database. Do not put that password in the repository. Review the migration before applying it to a project with existing tables or data. Existing Supabase Auth users get profile and preference rows through the migration backfill; new signups get them from the Auth trigger.

## Data access rules

- Customers can read and update only their own profile fields and preferences. Browser updates cannot change account role or status.
- Public users can read approved and published venue details. Organization owners and authorized staff can manage their organization's venue and station data.
- Customers and authorized venue staff can read only bookings, payments, and sessions they are allowed to see.
- Browser clients have no direct write access to bookings, payments, refunds, sessions, webhook events, or audit logs.
- Booking holds are created through `create_booking_hold`, which checks the authenticated user, venue approval, operating hours, station state, duration, and server-side price. Holds expire after ten minutes. The database exclusion constraint prevents overlapping reservations under concurrent requests.
- Payment/order functions are restricted to `service_role`. A server webhook must verify Razorpay's signature before calling them and must deduplicate provider event IDs.
- The payment table stores provider references and integer minor-unit amounts. It must never store card numbers, CVV, bank passwords, or provider secrets.

## Important app integration still required

Applying SQL creates safe storage but does not switch the current pages to it. The current booking UI still uses browser storage and the current Razorpay routes still price static catalog entries. Before accepting payments, the app must call the database hold RPC, create a Razorpay order using the returned `amount_minor`, persist the provider order using `record_razorpay_order`, and confirm the booking only after server-side payment verification/webhook processing. Customer booking/profile/settings pages also need to read and write these Supabase tables instead of the local Zustand data. Old browser-local booking history cannot be automatically moved by this SQL migration.

No database migration has been applied to the live Supabase project from this workspace. Run the CLI commands above after rotating the Supabase secret that was shared in chat.
