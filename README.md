# Tracklyn

### Gaming venue discovery and booking

Tracklyn is a Next.js 16 gaming venue marketplace and booking UI. It includes Supabase Auth with email/password and Google OAuth, a protected admin console and API, a Supabase migration for user/venue/booking data, browser-persisted customer booking state, sample catalog data, and Vercel serverless Razorpay order routes.

## Run locally

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000. Add a Supabase Project URL and publishable key to `.env.local` to connect authentication. Razorpay checkout requires test keys; see [Vercel deployment](docs/VERCEL-DEPLOYMENT.md).

## Deploy to Vercel

Import this repository as a Vercel project with the repository root as its Root Directory. Vercel detects Next.js from `package.json`; `vercel.json` pins the framework and build commands. Set environment variables separately for Preview and Production.

## Current implementation boundary

The app still needs its database migration applied and booking/profile pages wired to those tables before data is durably stored. Razorpay webhook reconciliation, refunds, QR check-in, complete venue-owner workflows, and Vercel Cron handlers remain pending. Do not treat a Razorpay callback in this prototype as a production booking confirmation.

Supabase Auth and initial admin workflows are integrated. Configure Google and admin roles using [Authentication and RBAC](docs/AUTHENTICATION-RBAC.md), then apply the SQL migration using [Database setup](docs/DATABASE-SETUP.md). The API routes in `app/api` deploy as Next.js Vercel Functions; there is no separate NestJS API project in this repository today.

## Commands

```bash
npm run dev
npm run build
npm run lint
```

Run `npx tsc --noEmit` for a standalone type check. Confirm payment and database workflows against Supabase and Razorpay test mode before release.
