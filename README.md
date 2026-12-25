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

This repository is still a frontend prototype, not the full SaaS in the product brief. Supabase Auth/Postgres, Prisma, NestJS, persistent server-side booking holds, database overlap constraints, webhook processing, refunds, QR check-in, owner/admin RBAC, and Vercel Cron handlers have not yet been implemented. The current catalog and booking records are not authoritative shared database records. Do not treat a Razorpay callback in this prototype as a production booking confirmation.

Supabase Auth is integrated in the current frontend. Supabase Postgres persistence, Prisma migrations, and server-side role authorization are still pending. The API routes in `app/api` deploy as Next.js Vercel Functions; there is no separate NestJS API project in this repository today.

## Commands

```bash
npm run dev
npm run build
npm run lint
```

`npm run lint` currently needs an ESLint package and configuration. Confirm build and type-check results in the target environment before release.
