# Supabase and admin setup

The customer and admin areas use Supabase Auth and Supabase Postgres. Configure the project variables from `.env.example`. Keep `SUPABASE_SECRET_KEY` server-only and do not commit real credentials.

## Apply database migrations

From the repository root:

```powershell
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Migrations create account profiles and preferences, venue/station/booking/payment storage, admin audit records, cafes, tournaments, ratings, and the six existing game zones with stations, amenities, and operating hours. Customer and admin lists read the persisted records and show the newest game zones first.

## Configure authentication

In Supabase Dashboard, enable Email and Google providers under Authentication. Add your app URL and local URL (`http://localhost:3000/`) to allowed redirects. Google sign-in uses the callback URL supplied by the Supabase Google provider settings.

Create an admin user with Supabase Auth, then promote the matching profile in SQL Editor:

```sql
update public.profiles p
set role = 'SUPER_ADMIN', account_status = 'ACTIVE'
from auth.users u
where p.id = u.id and lower(u.email) = lower('<admin-email>');
```

Admin API requests validate the bearer token and check the active `SUPER_ADMIN` role server-side. Customer profile updates only allow user profile fields and notification/game preferences. Wallet balances, card numbers, payment secrets, and authentication tokens are not stored in preference JSON.

## Start the NestJS API

```powershell
cd backend
npm install
npm run dev
```

Set `CORS_ORIGINS` to the trusted frontend origin list. The service requires the same Supabase URL, publishable key, and server-only secret key as the Next.js server. Available endpoints and details are documented in [supabase-and-nest-setup.md](./supabase-and-nest-setup.md).
