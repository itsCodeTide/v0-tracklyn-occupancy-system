# Admin console on `main`

The app uses Supabase Auth and Supabase Postgres for customer and admin accounts. Admin sign-in is at `/admin/login`; it requires an active `SUPER_ADMIN` profile.

## Configure Vercel

Add these variables to the Vercel project for Development, Preview, and Production as needed:

```text
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
SUPABASE_SECRET_KEY=<server-only secret key>
```

Keep `SUPABASE_SECRET_KEY` server-only. Do not add it to a `NEXT_PUBLIC_` variable or commit it. See [SUPABASE-AUTH-SETUP.md](SUPABASE-AUTH-SETUP.md) for environment and Google OAuth configuration.

## Apply the database SQL

The admin schema is in the ordered migrations under `supabase/migrations`. From the repository root run:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

The migrations create profiles and role checks, venue and station records, bookings and payment records, the server-side admin booking function, audit/outbox records, cafe verification/menu/reservations, venue and cafe image buckets, and tournament records. `db push` applies them in filename order. Review the SQL files before applying them to a project with existing data.

## Create the first super admin

1. In Supabase Dashboard, enable Email/password under **Authentication → Providers**.
2. Create the admin account under **Authentication → Users → Add user** and confirm its email.
3. In **SQL Editor**, run this query after replacing the email with the same account email:

```sql
insert into public.profiles (id, email, full_name, role, account_status)
select
  u.id,
  u.email,
  coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), 'Platform Admin'),
  'SUPER_ADMIN',
  'ACTIVE'
from auth.users u
where lower(u.email) = lower('<admin-email>')
on conflict (id) do update set
  role = 'SUPER_ADMIN',
  account_status = 'ACTIVE';
```

Then open `/admin/login` and sign in with that Supabase account. Each admin API request validates the Supabase access token and rechecks the active `SUPER_ADMIN` role on the server.

## Admin data boundary

Admins can manage Supabase users, venues, stations, seat reservations, cafes, cafe menus and reservations, tournaments, and media. Customer profiles, preferences, bookings, and payment metadata are stored in Supabase as well.
