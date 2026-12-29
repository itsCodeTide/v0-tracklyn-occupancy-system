# Tracklyn Architecture

This folder describes how Tracklyn is structured, how a request moves through it, and how its data is organized. It is based on the repository code and Supabase migrations, including areas where the implementation has more than one path.

## Read in this order

1. [System overview](system-overview.md) — components, boundaries, and deployment view.
2. [Frontend and backend](frontend-backend.md) — application responsibilities, API conventions, and request flow.
3. [Database design](database-design.md) — data domains, relationships, RLS, and transaction strategy.
4. [Core workflows](workflows.md) — sign-in, booking and payment, event registration, and occupancy.
5. [Security and operations](security-and-operations.md) — credentials, roles, local development, deployment, and operational guidance.

## Architecture status

Tracklyn is an npm-workspaces monorepo. The Next.js App Router frontend is at the repository root, the NestJS REST API is in `apps/api`, shared TypeScript contracts are in `packages/shared`, and Supabase SQL migrations are in `supabase/migrations`.

The runtime is currently hybrid. The frontend uses the NestJS API for many business actions, while some Next.js route handlers and client account flows access Supabase directly. The database also contains both the newer `bookings` model and a legacy `app_bookings` / `app_booking_seats` model. These are documented as current behavior; the docs do not assume that every screen has already migrated to one path.

## Source of truth

For behavior, check source files and migrations first. These documents are an architectural map and can become stale as code changes. Keep them updated when adding domains, changing data ownership, changing authentication, or moving a flow between the Next.js app and NestJS API.
