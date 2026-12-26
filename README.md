# Tracklyn

Tracklyn is a Next.js gaming venue marketplace deployed as a single Vercel project. It uses Supabase Auth and Postgres for accounts, game zones, seats, booking holds, payments, and admin records. Admin access is role checked on every server API request.

## Run locally

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Set the Supabase URL and publishable key in `.env.local`. Do not commit `.env.local` or send server secrets in chat.

## Deploy

Connect this repository to Vercel, use branch `version-2` and Root Directory `.`, then set the environment variables from `.env.example`. Apply all migrations in `supabase/migrations` to your Supabase project. For the complete provider, admin, Redis, Kafka, and payment setup see [Deployment and integrations](docs/VERCEL-DEPLOYMENT.md), [Authentication and RBAC](docs/AUTHENTICATION-RBAC.md), and [Database setup](docs/DATABASE-SETUP.md).

## Current implemented workflows

- Email/password and Google sign-in through Supabase Auth.
- Super-admin access to user roles/status, game-zone registration and approval, seat/station availability and pricing, and reservations made for existing customers.
- Published venues and configured seats appear in the database-backed game-zone pages. No venue or seat demo rows are inserted by the migrations.
- Customer online bookings use server-priced, expiring seat holds, a database overlap constraint, Razorpay order verification, and saved booking records.
- Redis can rate-limit admin API requests. Kafka REST Proxy can receive admin events from a durable Supabase outbox; failed sends remain queued for retry.

Credentials for Google OAuth, Redis, Kafka, and Razorpay are configured in their respective providers and Vercel environment settings. Features requiring those credentials stay unavailable until configured.

## Commands

```bash
npm run dev
npm run lint
npx tsc --noEmit
npm run build
```
