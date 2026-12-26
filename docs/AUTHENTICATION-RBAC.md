# Supabase authentication and admin RBAC

## Fix Google login: provider is not enabled

The app calls Supabase Auth's Google provider. The error `Unsupported provider: provider is not enabled` means Google is disabled in the Supabase project, or the provider settings were not saved.

1. In Google Cloud Console, create an OAuth client with type **Web application**.
2. Add your production origin and `http://localhost:3000` as authorized JavaScript origins.
3. In Supabase open **Authentication > Sign In / Providers > Google**. Copy the callback URL displayed there (typically `https://<project-ref>.supabase.co/auth/v1/callback`) into Google's authorized redirect URIs.
4. Copy the Google client ID and client secret into the Supabase Google provider settings, turn **Enable Sign in with Google** on, and save.
5. In Supabase **Authentication > URL Configuration**, set Site URL to the production origin. Add `http://localhost:3000/**`, the production callback `https://<your-domain>/auth/callback`, and a Vercel preview pattern such as `https://*-<team-slug>.vercel.app/**` to Redirect URLs.
6. Try Google login again. Customers land on `/gamingzone`; super admins land on `/admin`. The callback preserves an allowed `next` path, such as `/cafe`. If the same provider error persists, confirm Vercel's `NEXT_PUBLIC_SUPABASE_URL` points to this exact Supabase project.

Google credentials belong in Supabase's provider settings, not in browser environment variables. See [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) and [redirect allow-list details](https://supabase.com/docs/guides/auth/redirect-urls).

## Roles and first admin

New Auth users start as `CUSTOMER`. Browser clients cannot update profile role or account status. Only an active `SUPER_ADMIN` can access `/admin` and `/api/admin/*`. Admins use normal Supabase login; there is no public admin signup or bypass password.

After applying every database migration and signing up with the account that should be the first admin, run once in Supabase SQL Editor:

```sql
update public.profiles
set role = 'SUPER_ADMIN'
where email = 'admin@example.com';
```

Verify exactly one row was updated. Sign out and back in to reload the role. The server validates the Auth token and active database profile before using the server-only Supabase key.

## Admin operations

Super admins can manage user roles and account status, invite users or another super admin by email, register and approve game zones, add seats/stations, change seat price and maintenance status, and reserve a seat for an existing customer. New game zones start with no seats and no bookings. New seats start available. An admin-created reservation is confirmed but stays payment-pending; the system never labels an outside payment as captured. Customer seat bookings use a temporary database hold, an overlap constraint, Razorpay verification, and persisted booking records. Seat availability refreshes in open browsers every five seconds.

Admins can register cafes with owner contact details. A cafe stays private while pending. An admin must check the owner/business details and select **Verify and publish** before customers can see it or request a visit reservation. The app does not create fake cafe businesses or customer accounts.

## Environment variables

- Required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Admin server routes: `SUPABASE_SECRET_KEY` (server-only; use a rotated value, not the key previously shared in chat).
- Online seat checkout: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID`.
- Redis admin rate limit: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
- Kafka REST delivery: `KAFKA_REST_PROXY_URL`, `KAFKA_REST_USERNAME`, `KAFKA_REST_PASSWORD`, `KAFKA_TOPIC`, and `CRON_SECRET` for the retry endpoint.

Never put service or provider secrets in `NEXT_PUBLIC_*` variables or commit them. See [Vercel deployment](VERCEL-DEPLOYMENT.md) for managed service setup.
