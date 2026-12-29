# System Overview

## What the system does

Tracklyn is a gaming venue marketplace and operations platform. Customers discover gamezones and gaming cafes, manage an account, book stations or seats, register for events and tournaments, and view notifications. Venue teams and platform administrators manage organizations, venues, schedules, bookings, occupancy, reviews, payments, and platform configuration.

## Runtime components

| Component | Repository location | Responsibility |
|---|---|---|
| Web application | `app/`, `components/`, `lib/` | Next.js 16 App Router pages, client interactions, admin UI, server route handlers, UI state, and browser Supabase client. |
| REST API | `apps/api/src/` | NestJS 11 endpoints, validation, authentication, role and permission checks, business workflows, audit events, and integrations. |
| Shared contracts | `packages/shared/src/` | Roles, permissions, enums, DTO types, and shared helpers used by the web app and API. |
| Identity | Supabase Auth | Email/password and Google OAuth identity, JWT access tokens, and user sessions. |
| Application database | Supabase PostgreSQL | Profiles, organizations, venues, bookings, events, payments, occupancy, authorization metadata, and audit data. |
| File storage | Supabase Storage | Venue, cafe, event, and avatar images. Access is controlled by bucket policies and server upload flows. |
| Live updates | Supabase Realtime | Publication of selected public or user-facing tables such as venues, events, bookings, notifications, and occupancy snapshots. |
| Payment provider | Razorpay | External order creation and payment processing. Tracklyn stores provider references and verifies signed payment results. |

## System context

```mermaid
flowchart LR
  Customer[Customer browser]
  Staff[Venue staff / admin browser]
  Web[Next.js web app]
  API[NestJS REST API]
  NextRoutes[Next.js route handlers]
  Auth[Supabase Auth]
  DB[(Supabase PostgreSQL)]
  Storage[Supabase Storage]
  RT[Supabase Realtime]
  Razorpay[Razorpay]

  Customer --> Web
  Staff --> Web
  Web -->|Bearer JWT, JSON| API
  Web -->|some existing flows: public key + RLS| DB
  Web -->|legacy/admin/payment paths| NextRoutes
  NextRoutes --> DB
  API --> Auth
  API -->|service or user-scoped Supabase client| DB
  API --> Storage
  DB --> RT
  Web -. subscriptions .-> RT
  API --> Razorpay
  NextRoutes --> Razorpay
```

Solid paths represent the primary documented interaction. The direct browser and Next.js route-handler paths exist in this codebase and should be considered during security reviews and migrations.

## Deployment view

In production, deploy the Next.js application and NestJS API as separate server workloads. Supabase provides managed Auth, PostgreSQL, Storage, and Realtime. Razorpay is an external dependency. The web application calls the API using `NEXT_PUBLIC_API_URL`; the API allows the deployed web origin through `CORS_ORIGINS`.

For local development, the intended defaults are Next.js on port 3000 and NestJS on port 4000. If port 3000 is busy, Next.js can run on 3001; configure API CORS to allow that origin if browser requests are blocked.

## Trust boundaries

1. A browser may hold the Supabase publishable key and a user's access token. It must never receive the Supabase secret/service-role key or Razorpay secret.
2. The NestJS API validates bearer tokens and loads an active profile before protected endpoints run. It then applies role and permission metadata and resource-specific checks.
3. Supabase RLS is the database-level boundary for browser access. A privileged server client bypasses RLS, so every API query made with it must enforce user, organization, and venue scope in application code.
4. Razorpay responses are untrusted until signatures are verified on the server. Webhooks must be signature-checked and processed idempotently.
