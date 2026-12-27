# Supabase and NestJS setup

## Supabase project

Use the project URL and publishable key in browser code. Keep the secret key server-only. Never commit `.env.local`, put a secret key in a `NEXT_PUBLIC_*` variable, or put either key into client code.

Create `.env.local` at the repository root with these names, then paste the corresponding values from Supabase **Project Settings → API Keys**:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=YOUR_SECRET_KEY
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
```

`NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_URL` must point to the same project. The frontend uses the first URL and publishable key. Next.js server routes and NestJS use `SUPABASE_URL` and the secret key. Nest validates user access tokens with the publishable key. The app currently validates tokens through Supabase Auth, so `SUPABASE_JWKS_URL` is not required.

Apply the migrations to the project:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

The Supabase CLI login and database password are separate from the API secret key. If you don't want to use the CLI, open **SQL Editor** in the project dashboard and run the files in `supabase/migrations/` in filename order.

In **Authentication → URL Configuration**, set the Site URL to your frontend origin and add `http://localhost:3000/**` to Redirect URLs for local development. Add the deployed frontend origin too. Enable Email under **Sign In / Providers**. For Google, enable the Google provider and configure the OAuth client callback URL displayed on the Supabase provider page in Google Cloud.

Create the first admin by signing up through the app. Then, in the Supabase SQL Editor, promote that account by its exact auth user UUID:

```sql
update public.profiles
set role = 'SUPER_ADMIN'
where id = 'AUTH_USER_UUID_HERE';
```

Keep role changes server controlled after setting up the first admin.

The migrations create six previously shipped game zones, their stations, operating hours, and amenities. New venues are inserted with a later `created_at`, and the customer list sorts newest first, so additions appear above the existing zones.

## Run the apps

```powershell
npm install
npm run dev
```

Install and run the Nest API separately:

```powershell
cd backend
npm install
npm run dev
```

Nest listens on port `4000` by default and loads Supabase credentials from the repository's `.env.local`. Set `CORS_ORIGINS` in the process environment to a comma-separated list of trusted frontend origins. Game zone list/detail/availability/ratings and admin game zone creation use Nest when `NEXT_PUBLIC_API_BASE_URL` is set. The remaining admin, booking, cafe, tournament, and payment APIs still use the Next route handlers. Nest's routes are `GET /api/auth/me`, `GET /api/gamezones`, `GET /api/gamezones/availability`, `GET /api/gamezones/:slug`, `POST /api/gamezones/:slug/ratings`, and `POST /api/admin/venues`. Admin routes require a Supabase bearer token and an active `SUPER_ADMIN` profile.

For production, configure the same four Supabase variables in both the frontend hosting environment and the Nest hosting environment. Set `NEXT_PUBLIC_API_BASE_URL` only in the frontend environment to the public Nest API origin ending in `/api`. Set Nest `CORS_ORIGINS` to the exact frontend origin (for example, `https://your-site.example`). Deploy the Next frontend and Nest API as separate services, then redeploy both after changing environment variables. Do not expose `SUPABASE_SECRET_KEY` in the frontend hosting's browser-visible variables.

Do not put `SUPABASE_SECRET_KEY` in a `NEXT_PUBLIC_*` variable or commit a real `.env.local` file. Configure Google OAuth and payment credentials in the appropriate project dashboards before enabling those integrations.
