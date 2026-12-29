# Tracklyn v3 Architecture

Tracklyn uses a pragmatic **npm workspaces monorepo** that preserves the existing Next.js 16 frontend at the repository root while introducing a production NestJS REST API (`apps/api`) and shared TypeScript contracts (`packages/shared`).

```text
tracklyn/
├── app/                     # Next.js 16 App Router frontend (customer marketplace + /admin dashboard)
├── components/              # Preserved shadcn/ui + Radix + shared layout components
├── hooks/                   # Frontend hooks
├── lib/                     # Supabase client, NestJS API client, realtime hooks, catalog mappers, Zustand stores
├── apps/
│   └── api/                 # NestJS 11 REST API (Swagger at /api/docs, RBAC guards, Helmet, Throttler)
│       ├── src/
│       │   ├── admin/       # Overview KPIs, audit logs, platform settings
│       │   ├── analytics/   # DB-driven booking trends, revenue, occupancy reports
│       │   ├── auth/        # Register (always CUSTOMER), login, refresh, logout, forgot-password, me, profile
│       │   ├── availability/# Venue/station slot availability & conflict windows
│       │   ├── bookings/    # Concurrency-safe booking holds (GiST), cancel, admin status updates
│       │   ├── cafes/       # Gaming cafes CRUD & verified legacy cafe menus
│       │   ├── common/      # AuthGuard, RolesGuard, PermissionsGuard, AuditService, ExceptionFilter, LoggingInterceptor
│       │   ├── config/      # Environment configuration loader
│       │   ├── database/    # Supabase service & user-scoped client factory
│       │   ├── events/      # Events CRUD + atomic register_for_event_atomic RPC + attendees
│       │   ├── favorites/   # Customer favorite venues
│       │   ├── gamezones/   # Gamezones CRUD & public filtered discovery
│       │   ├── health/      # GET /health with DB reachability check
│       │   ├── notifications/# User notifications + admin broadcast
│       │   ├── occupancy/   # Estimated vs check-in vs IoT sensor occupancy tracking + history
│       │   ├── organizations/# Business CRUD, approve/suspend, assign venue admins
│       │   ├── payments/    # Razorpay orders, timing-safe HMAC verification, webhooks, refunds
│       │   ├── permissions/ # Permission catalog
│       │   ├── reviews/     # Verified booking reviews + moderation
│       │   ├── roles/       # Role catalog & default permissions
│       │   ├── tournaments/ # Tournaments CRUD + atomic team/solo registration + results
│       │   ├── uploads/     # Validated image uploads to Supabase Storage
│       │   ├── users/       # Customer & admin user management
│       │   └── venues/      # Unified venues & stations CRUD
│       └── test/            # Jest unit tests (HMAC, RBAC guards, helpers)
├── packages/
│   └── shared/              # Shared roles, permissions, enums, DTO interfaces, utilities
├── supabase/
│   ├── migrations/          # Ordered SQL migrations (20261225000100 .. 20261228000100)
│   ├── seed.sql             # Optional dev seed (requires an existing SUPER_ADMIN)
│   └── config.toml
└── docs/                    # Setup, architecture, API, and deployment guides
```

## Security & Data Boundaries

- **No frontend privilege escalation:** `POST /auth/register` always creates `CUSTOMER` profiles. Admin roles (`SUPER_ADMIN`, `PLATFORM_ADMIN`, `VENUE_ADMIN`) can only be granted server-side or via the documented SQL bootstrap.
- **No service-role keys in the browser:** `SUPABASE_SECRET_KEY` and `RAZORPAY_KEY_SECRET` live only on the server.
- **Concurrency safety:**
  - Station bookings use PostgreSQL `create_booking_hold` + a GiST exclusion constraint (`bookings_station_no_overlap`).
  - Shared seat holds use `app_booking_seats` primary-key uniqueness + 10-minute expiration.
  - Event and tournament registrations use row-locked atomic RPCs (`register_for_event_atomic`, `register_for_tournament_atomic`) with idempotency keys.
- **Occupancy honesty:** Tracklyn explicitly labels whether occupancy is `ESTIMATED_FROM_BOOKINGS`, `OBSERVED_CHECKIN`, or `IOT_SENSOR`.

