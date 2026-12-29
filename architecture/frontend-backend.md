# Frontend and Backend Design

## Frontend

The frontend uses Next.js App Router. Route groups organize customer-facing pages under `app/(main)` and sign-in pages under `app/(auth)`. The admin experience lives under `app/admin`. Shared UI and layout components live in `components/`; API, auth, Supabase, catalog mapping, local state, and realtime helpers live in `lib/`.

The browser Supabase client in `lib/supabase.ts` is initialized from `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. It persists the user's session and is suitable only for operations permitted by the signed-in user's RLS policies. `lib/api-client.ts` attaches the current access token to requests sent to the NestJS API and converts non-2xx responses into `ApiClientError` instances.

Zustand state in `lib/store.ts` supports UI and account state. It is not the authoritative database. A refresh or another device must be able to reconstruct important user data from Supabase or the API.

## Backend

The NestJS API is composed in `apps/api/src/app.module.ts`. Feature modules group controllers and services by domain: auth, organizations, venues, gamezones, cafes, events, tournaments, bookings, availability, payments, reviews, notifications, favorites, occupancy, uploads, analytics, and administration.

Controllers define HTTP routes and DTO validation. Services implement the domain operation and access Supabase through `SupabaseService`. The API publishes Swagger at `/api/docs`, a health endpoint at `/health`, and applies global throttling, authentication, role, and permission guards.

`SupabaseService` exposes three distinct access patterns:

- A service client for privileged server operations. This bypasses RLS and must be paired with explicit authorization in the API.
- An auth client for token validation and public auth operations.
- A user-scoped client that forwards the caller's JWT. This preserves `auth.uid()` and RLS semantics, including the station booking hold RPC.

## Current data access paths

| Path | Current use | Security boundary |
|---|---|---|
| Browser → NestJS API → Supabase | Many catalog, admin, booking, payment, occupancy, review, and organization operations. | NestJS bearer-token validation, guards, service-level scope checks, and database constraints/RPCs. |
| Browser → Supabase | Some account/profile/preferences and legacy booking/payment reads or writes in `lib/auth-context.tsx` and `lib/store.ts`. | Supabase Auth JWT plus table grants and RLS policies. |
| Browser → Next.js route handler → Supabase/provider | Existing admin route handlers and payment routes under `app/api/`. | Route-handler authentication and server environment secrets; inspect each handler because this is a separate API surface. |
| API → Supabase user-scoped RPC | Operations needing the database to know the authenticated user, such as `create_booking_hold`. | Supabase JWT context, RLS, function grants, constraints, and RPC validation. |

The presence of `app/api/` does not mean those handlers are part of the NestJS API. They are endpoints hosted by the Next.js deployment and can have different auth, logging, and configuration behavior.

## Standard request lifecycle

```mermaid
sequenceDiagram
  participant UI as Next.js page/component
  participant Client as lib/api-client.ts
  participant API as NestJS controller/service
  participant Guard as Auth / role / permission guards
  participant DB as Supabase PostgreSQL

  UI->>Client: User action + request DTO
  Client->>Client: Read Supabase access token
  Client->>API: HTTP request + Bearer token
  API->>Guard: Validate JWT and active profile
  Guard-->>API: Attach user, org memberships, permissions
  API->>API: Validate DTO and resource scope
  API->>DB: Query or call transaction-safe RPC
  DB-->>API: Result or constraint error
  API-->>Client: JSON response or normalized error
  Client-->>UI: Data or ApiClientError
```

Not every current feature follows this sequence. Direct Supabase and Next.js route-handler paths are called out above so new work can choose a consistent owner.

## Recommended ownership rules for new work

1. Put domain rules, payment decisions, cross-record mutations, admin operations, and audit-worthy actions in NestJS services.
2. Use browser Supabase access for sign-in/session handling, realtime subscriptions, and narrowly scoped reads or self-service writes protected by RLS.
3. Keep route handlers only where Next.js-specific server behavior is required. Avoid implementing the same business operation in both Next.js and NestJS.
4. Define request/response DTOs and enums in `packages/shared` when both app and API need the same contract. Keep server secrets and provider SDKs in server-only code.
5. Treat UI state as a cache. Persist business state in PostgreSQL and define how the UI refreshes or invalidates cached data after a mutation.
