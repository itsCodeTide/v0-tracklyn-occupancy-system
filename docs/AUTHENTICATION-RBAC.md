# Supabase authentication and admin RBAC

## Google OAuth setup

The login and signup screens call Supabase Auth's Google provider. Configure the provider once in Supabase:

1. In Google Cloud Console, create an OAuth client with application type **Web application**.
2. Add the Tracklyn production origin and `http://localhost:3000` as authorized JavaScript origins.
3. Copy the callback URL shown on Supabase **Authentication → Sign In / Providers → Google** (typically `https://<project-ref>.supabase.co/auth/v1/callback`) into Google's authorized redirect URIs.
4. Copy the Google client ID and client secret into the Supabase Google provider settings and enable the provider.
5. In Supabase **Authentication → URL Configuration**, set Site URL to the production origin. Add `http://localhost:3000/**`, the exact production URL, and a Vercel preview pattern such as `https://*-<team-slug>.vercel.app/**` to Redirect URLs.

Google OAuth client credentials belong in Supabase's provider settings; they are not browser environment variables. See [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) and [redirect allow-list details](https://supabase.com/docs/guides/auth/redirect-urls).

## Roles and first admin

The migration creates a `profiles` row for each Auth user. New users start as `CUSTOMER`. Profile role and account status are not writable by the browser. Venue staff permissions come from active organization membership; only an active `SUPER_ADMIN` can use `/admin` and the `/api/admin/*` handlers.

After applying the migration and signing up with the account that should be the first admin, promote that account once from Supabase SQL Editor:

```sql
update public.profiles
set role = 'SUPER_ADMIN'
where email = 'admin@example.com';
```

Check that exactly one row was updated. Then sign out and sign in again so the frontend reloads the database role. The browser cannot grant itself the admin role. Admin API handlers also recheck the profile role from the verified Supabase session before creating a server-only client with `SUPABASE_SECRET_KEY`.

## Environment variables

Required for the current auth flow:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Required to activate the admin API handlers:

- `SUPABASE_SECRET_KEY` (server-only; rotate the value previously shared in chat before adding it)

Never add the secret key to a `NEXT_PUBLIC_*` variable or commit it. The service client is created only after the request's Supabase user is verified and its database profile is confirmed as an active super admin.

## Admin features

The admin console currently reads user, venue, booking, and captured-payment metrics. It lists recent users, venues, and bookings; lets super admins approve, reject, suspend, and restore venues; lets super admins change user roles and account status; and writes audit records for those changes. It requires the database migration to have been applied. It does not yet manage tournament/event catalogs, refunds, support tickets, or platform settings.
