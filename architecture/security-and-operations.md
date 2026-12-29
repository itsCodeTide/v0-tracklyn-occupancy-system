# Security and Operations

## Authentication and authorization

- Supabase Auth issues the access token. Send it as `Authorization: Bearer <token>` to protected NestJS endpoints.
- The NestJS global `AuthGuard` validates the token with Supabase Auth, loads the matching profile, rejects inactive accounts, and attaches the user and active organization IDs to the request.
- `RolesGuard` and `PermissionsGuard` evaluate route metadata. Services still need resource-level checks, such as whether the user owns a booking or belongs to its venue organization.
- The browser uses only the publishable Supabase key. Database RLS and grants must restrict every browser-visible table and operation.
- New accounts are created as customers. Administrative role assignment is a controlled server-side/database operation documented in `docs/MAIN-ADMIN-SETUP.md`.

## Secrets and environment

Frontend public configuration uses `NEXT_PUBLIC_*`. These values are compiled into client-visible code and must not contain secrets. Server-only values include `SUPABASE_SECRET_KEY`, Razorpay secret/webhook keys, and the IoT sensor API key. Keep real values in ignored local environment files or the deployment secret manager; do not commit them.

The frontend reads `.env.local`. The API loads `.env.local` and `.env` according to its NestJS config setup. Typical local API values are in `apps/api/.env.example`; frontend values are in `.env.example`.

## Local development

From the repository root:

```powershell
npm install
npm run dev
```

In a second terminal:

```powershell
npm run dev:api
```

Defaults are frontend `http://localhost:3000`, API `http://localhost:4000`, health `http://localhost:4000/health`, and Swagger `http://localhost:4000/api/docs`. If frontend uses port 3001, add `http://localhost:3001` to the API `CORS_ORIGINS` value. Supabase credentials must point to a configured Supabase project with the migrations applied for database-backed flows to work.

Useful workspace scripts are `npm run build:shared`, `npm run build:api`, `npm run build`, `npm run typecheck`, and `npm run lint`. API tests are available with `npm run test:api`.

## Production operation

- Deploy the web application and API independently, with separate environment configuration and release health checks.
- Set exact allowed frontend origins in `CORS_ORIGINS`; do not use a broad wildcard for authenticated production traffic.
- Apply Supabase migrations as a controlled release step. Keep schema and application rollout compatible, especially for renamed or newly required columns.
- Configure Razorpay test/live credentials to match the environment. Configure webhook URL and secret, verify signatures, and preserve event-id deduplication.
- Confirm Supabase Storage bucket policies and file size/MIME limits. Do not trust client-provided file metadata alone.
- Use `/health` for API liveness/dependency visibility and monitor API errors, database connectivity, payment webhook failures, booking conflicts, and expiring holds.
- Back up the database and decide retention for audit logs, payment records, occupancy history, and customer data.

## Current design risks to track

These are architectural follow-up items visible from the current repository, not claims that the system is unavailable:

1. **Multiple server surfaces:** NestJS and Next.js route handlers both perform admin or payment work. Establish one owner per domain action and align auth, validation, logging, and audit coverage before adding more paths.
2. **Booking model overlap:** `bookings` and `app_bookings` / `app_booking_seats` coexist. Decide which is canonical for each product flow, document any mapping, and plan consolidation or explicit integration.
3. **Privileged database access:** Most API services use the Supabase service client. Review every query for tenant/resource scoping because RLS does not apply to that client.
4. **RBAC source consistency:** The API guard's role permissions are derived from shared defaults, while database role-permission tables also exist. Decide whether permissions are code-owned or database-owned and avoid silent divergence.
5. **Realtime consistency:** Realtime publication does not replace authorization or persistence rules. Confirm each table's publication, RLS behavior, payload needs, and client subscription cleanup.
6. **Operational jobs:** Booking hold expiry and notification/outbox delivery need reliable scheduling/worker behavior in production. Confirm the deployed mechanism and alert on backlog or stuck records.

## Change review checklist

For a new feature, identify its owner (Next.js, NestJS, SQL/RPC, or provider), its data source of truth, its auth and tenant scope, its failure/retry behavior, whether it needs idempotency, its audit/realtime requirements, and the migration/deployment sequence. Update the architecture docs alongside material boundary or schema changes.
