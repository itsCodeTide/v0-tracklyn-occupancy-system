# Tracklyn v3 Deployment & Local Run Guide

## 1. Local Development

### Prerequisites
- Node.js 20+ (tested on Node 24)
- npm 10+
- A Supabase project with migrations applied

### Install & Build
```bash
npm install
npm run build:shared
```

### Apply Database Migrations
```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Optional development seed (run ONLY after creating your first `SUPER_ADMIN` per `docs/MAIN-ADMIN-SETUP.md`):
Run `supabase/seed.sql` in the Supabase SQL Editor.

### Configure Environment Variables
1. Copy `.env.example` to `.env.local` and set your Supabase public URL, publishable key, and `NEXT_PUBLIC_API_URL=http://localhost:4000`.
2. Copy `apps/api/.env.example` to `apps/api/.env` and set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CORS_ORIGINS=http://localhost:3000`, and optional Razorpay / IoT keys.

### Run Frontend & Backend
In terminal 1 (NestJS API):
```bash
npm run dev:api
# Runs on http://localhost:4000
# Swagger UI: http://localhost:4000/api/docs
# Health check: http://localhost:4000/health
```

In terminal 2 (Next.js frontend):
```bash
npm run dev
# Runs on http://localhost:3000
```

## 2. Production Deployment

### Database (Supabase)
- Push all migrations in `supabase/migrations/` with `npx supabase db push`.
- Ensure Realtime is enabled for `venues`, `events`, `tournaments`, `bookings`, `notifications`, `occupancy_snapshots`, and `app_booking_seats`.
- Confirm storage buckets exist: `venue-images`, `cafe-images`, `event-posters`, `avatars`.

### Backend API (Render / Railway / AWS)
- Build command: `npm install && npm run build:api`
- Start command: `npm run start:api`
- Health check path: `/health`
- Required env vars:
  - `PORT=4000`
  - `NODE_ENV=production`
  - `CORS_ORIGINS=https://your-frontend.vercel.app`
  - `SUPABASE_URL`
  - `SUPABASE_PUBLISHABLE_KEY`
  - `SUPABASE_SECRET_KEY`
  - Optional: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `PAYMENTS_MODE=live`, `IOT_SENSOR_API_KEY`

### Frontend (Vercel)
- Framework preset: Next.js
- Build command: `npm run build`
- Required env vars:
  - `NEXT_PUBLIC_API_URL=https://your-api.example.com`
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `NEXT_PUBLIC_RAZORPAY_KEY_ID` (optional)
  - Server-only (if using Next.js payment API routes): `SUPABASE_SECRET_KEY`, `RAZORPAY_KEY_SECRET`

## 3. First SUPER_ADMIN Bootstrap
1. Create a user under **Supabase Dashboard → Authentication → Users → Add user** and confirm the email.
2. Run in **SQL Editor**:
```sql
insert into public.profiles (id, email, full_name, role, account_status)
select u.id, u.email, coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), 'Platform Super Admin'), 'SUPER_ADMIN', 'ACTIVE'
from auth.users u
where lower(u.email) = lower('<admin-email>')
on conflict (id) do update set role = 'SUPER_ADMIN', account_status = 'ACTIVE';
```
3. Sign in at `/admin/login`.

