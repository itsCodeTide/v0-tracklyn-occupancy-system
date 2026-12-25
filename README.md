# Tracklyn

### Gaming venue discovery and booking

Tracklyn is a Next.js 16 gaming venue marketplace and booking UI. The repository currently contains customer pages, Supabase Auth integration, browser-persisted account/booking state, sample catalog data, and Vercel serverless Razorpay order routes. The serverless routes use catalog prices and checkout no longer records simulated payments.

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

This repository is still a frontend prototype, not the full SaaS in the product brief. Supabase Auth is integrated and a Supabase SQL migration now defines protected user/venue data and booking/payment tables, but the migration has not been applied and the app has not yet switched its booking pages to those tables. NestJS, payment webhooks, refunds, QR check-in, complete owner/admin workflows, and Vercel Cron handlers remain pending. The current catalog and booking records are not authoritative shared database records. Do not treat a Razorpay callback in this prototype as a production booking confirmation.

Supabase Auth is integrated in the current frontend. Apply the SQL migration using [Database setup](docs/DATABASE-SETUP.md). The API routes in `app/api` deploy as Next.js Vercel Functions; there is no separate NestJS API project in this repository today.

## Commands

```bash
npm run dev
npm run build
npm run lint
```

Run `npx tsc --noEmit` for a standalone type check. Confirm payment and database workflows against Supabase and Razorpay test mode before release.
