# Supabase Auth and customer data

The app uses Supabase Auth for email/password and Google sign-in. Customer profiles, preferences, bookings, and payment metadata are stored in Postgres tables protected by row-level security.

## Local and deployment environment

Set these variables in `.env.local` and in the deployment environment:

```env
NEXT_PUBLIC_SUPABASE_URL=https://grzwedejgdwpwzrzctvq.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<Supabase publishable key>
SUPABASE_URL=https://grzwedejgdwpwzrzctvq.supabase.co
SUPABASE_SECRET_KEY=<server-only Supabase secret key>
```

The secret key is only used by server routes for privileged admin operations. Never add it to `NEXT_PUBLIC_*` variables or commit it. Restart the Next.js server after changing environment variables.

Apply the checked-in database migrations to the project:

```bash
npx supabase login
npx supabase link --project-ref grzwedejgdwpwzrzctvq
npx supabase db push
```

## Google OAuth

1. In Google Cloud Console, configure the OAuth consent screen and create an OAuth 2.0 Web application client.
2. Add `https://grzwedejgdwpwzrzctvq.supabase.co/auth/v1/callback` as an authorized redirect URI in that Google OAuth client.
3. In Supabase Dashboard, open **Authentication → Providers → Google**, enable Google, and enter the Google client ID and client secret. Save the provider settings.
4. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` (or your production domain) and add these Redirect URLs:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/**`
   - `https://<your-production-domain>/auth/callback`
5. In Google OAuth consent screen settings, publish or add the test users who need access.

Google client credentials are not present in the repository environment. They must be configured in the dashboards above before Google sign-in works.

## Tables and access

- `auth.users`: credentials and OAuth identities managed by Supabase Auth.
- `profiles`: account profile, created by the auth-user trigger.
- `user_preferences`: notification and gaming preferences plus app settings and saved payment method metadata.
- `app_bookings`: customer app bookings.
- `app_payments`: customer payment status metadata. Card numbers and payment secrets are not stored.
- Admin and venue tables remain in Supabase and use their existing RLS and server-side admin checks.

The `20261227000400_customer_supabase_data.sql` migration creates the customer booking/payment tables and RLS rules. Existing browser-local account data is not uploaded automatically; users will start with the account data in Supabase after signing in.
