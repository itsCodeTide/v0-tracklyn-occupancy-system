# Vercel deployment

## Current project

Deploy the existing Next.js app as one Vercel project from the repository root. Set the Root Directory to `.` and leave framework detection enabled (Next.js). `vercel.json` selects `npm ci` and `npm run build`. The app's `/api/*` handlers are deployed as Vercel Functions with the frontend.

## Environment variables

Set each variable in Vercel Project Settings → Environment Variables, separately for Development, Preview, and Production. Start with the names in `.env.example`. Add only the Razorpay test key pair to Preview while integration is being validated. `RAZORPAY_KEY_SECRET`, Supabase server secrets, database URLs, webhook secrets, and cron secrets must remain server-only. Never add secret values to `NEXT_PUBLIC_*` variables or commit `.env.local`.

Supabase Auth reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The core database migration is in `supabase/migrations`; follow [Database setup](DATABASE-SETUP.md) to apply it. The current app has not yet wired booking and payment pages to those database tables, and there is no NestJS API deployment target.

The admin API also requires `SUPABASE_SECRET_KEY` as a server-only variable. Configure Google OAuth and grant the first super-admin role using [Authentication and RBAC](AUTHENTICATION-RBAC.md). This source tree has no Clerk dependency or Clerk middleware. If a Vercel deployment still reports a Clerk `Missing secretKey` error, verify the project is building this repository's `version-2` branch from the repository root and redeploy with the build cache cleared.

## Supabase and payments

Create a Supabase project and configure Auth redirect URLs for localhost and the deployed app before migrating authentication. Enable Row Level Security for every exposed table. For Razorpay, create test credentials and configure a webhook to the eventual server-side webhook endpoint; the webhook endpoint is not implemented in this repository. Do not use live keys until persistent booking creation and webhook reconciliation exist.

## Deploy

1. Import the repository in Vercel.
2. Choose the repository root.
3. Add the environment variables for the selected environment.
4. Deploy and inspect the build logs.
5. Test the public marketplace and confirm checkout reports unavailable when gateway configuration is missing.

There is no second `apps/api` project to deploy yet. The requested two-project (Next.js + NestJS) topology needs the API application and its Vercel entry point to be implemented first.
