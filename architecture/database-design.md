# Database Design

## Design principles

- Supabase PostgreSQL is the persistent system of record; browser state is a projection/cache.
- UUID primary keys and foreign keys connect business entities. Status columns and check constraints express lifecycle rules.
- Money is stored as integer minor units (for example, paise) with a currency code. Convert to display units only at UI/provider boundaries.
- Timestamps are `timestamptz`; application input and output should use ISO 8601 timestamps and explicit time zones.
- Soft deletion (`deleted_at`) is used by selected catalog entities so public reads can exclude removed content without erasing history.
- Migrations in `supabase/migrations/` are ordered and are the schema change history. Apply new schema changes through a new migration rather than editing an already-applied migration.

## Domain map

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  PROFILES ||--o{ ORGANIZATION_MEMBERS : joins
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : includes
  ORGANIZATIONS ||--o{ VENUES : owns
  VENUE_CATEGORIES ||--o{ VENUES : classifies
  VENUES ||--o{ GAMING_STATIONS : contains
  VENUES ||--o| GAMEZONES : specializes
  VENUES ||--o| GAMING_CAFES : specializes
  VENUES ||--o{ PRICING_PACKAGES : offers
  VENUES ||--o{ AVAILABILITY_SLOTS : schedules
  PROFILES ||--o{ BOOKINGS : makes
  VENUES ||--o{ BOOKINGS : hosts
  GAMING_STATIONS ||--o{ BOOKINGS : reserves
  BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : changes
  BOOKINGS ||--o{ PAYMENTS : charges
  VENUES ||--o{ OCCUPANCY_SNAPSHOTS : measures
  ORGANIZATIONS ||--o{ EVENTS : organizes
  EVENTS ||--o{ EVENT_TICKETS : sells
  EVENTS ||--o{ EVENT_REGISTRATIONS : receives
  PROFILES ||--o{ EVENT_REGISTRATIONS : registers
  TOURNAMENTS ||--o{ TOURNAMENT_PARTICIPANTS : receives
  PROFILES ||--o{ TOURNAMENT_PARTICIPANTS : enters
  TOURNAMENTS ||--o{ TOURNAMENT_TEAMS : has
  PROFILES ||--o{ REVIEWS : writes
  VENUES ||--o{ REVIEWS : receives
  PROFILES ||--o{ NOTIFICATIONS : receives
```

This diagram shows the main domain relationships rather than every column or auxiliary table. Some supporting tables, including platform settings, webhook events, refunds, integration outbox, venue media/facilities, and legacy tables, are listed below.

## Table groups

| Domain | Tables present in migrations | Purpose |
|---|---|---|
| Identity and access | `profiles`, `user_preferences`, `roles`, `permissions`, `role_permissions` | Application profile linked to Supabase Auth, preferences, and RBAC catalog. Organization membership is stored in `organization_members`. |
| Business and catalog | `organizations`, `organization_members`, `venues`, `venue_categories`, `venue_images`, `venue_facilities`, `venue_operating_hours`, `gaming_stations`, `gamezones`, `gaming_cafes`, `cafes`, `cafe_menu_items`, `pricing_packages` | Organization ownership, public venue listings, station inventory, venue-specific details, and cafe catalog. `cafes` and `gaming_cafes` reflect legacy and newer shapes. |
| Scheduling and booking | `availability_slots`, `bookings`, `booking_items`, `booking_status_history`, `gaming_sessions`, `app_bookings`, `app_booking_seats` | Available time windows, newer station/venue bookings and history, plus a legacy/shared-seat booking path. |
| Payments | `payments`, `payment_webhook_events`, `refunds`, `app_payments` | Provider transactions, event deduplication, refund records, and legacy app payment rows. |
| Events and competition | `events`, `event_tickets`, `event_registrations`, `tournaments`, `tournament_teams`, `tournament_participants`, `tournament_results` | Ticketed events and solo/team tournament lifecycle. |
| Engagement and operations | `favorites`, `reviews`, `notifications`, `audit_logs`, `occupancy_snapshots`, `platform_settings`, `integration_outbox` | Customer engagement, user messaging, audit trail, occupancy history, platform settings, and durable integration work. |

## Important relationship and consistency notes

- `profiles.id` is tied to the Supabase Auth user. The auth trigger creates or synchronizes the public profile and preferences. Its update path preserves the existing application role and account status.
- An organization may have active members, and a venue belongs to an organization. Venue-scoped authorization should derive access through those relationships rather than trusting a submitted organization or venue ID.
- `bookings` is the richer operational booking model: it supports station/time reservation, status history, payment state, and venue operations. `app_bookings` and `app_booking_seats` support another app-level/shared-seat flow and are still read or written by some frontend code. `app_payments` is also present. Do not assume these datasets are interchangeable or automatically synchronized.
- A venue can carry a venue type and have corresponding `gamezones` or `gaming_cafes` detail. The `cafes` table and `gaming_cafes.legacy_cafe_id` preserve a connection to the older cafe representation.
- Event registration rows contain price and customer snapshots. This preserves the purchase context if a profile or event changes later.
- Occupancy snapshots keep a measurement source (`ESTIMATED_FROM_BOOKINGS`, `OBSERVED_CHECKIN`, or `IOT_SENSOR`) so consumers can distinguish operational estimates from observed counts.

## Transactions, concurrency, and idempotency

PostgreSQL is responsible for protecting invariants that must survive concurrent requests:

- Station booking holds use `create_booking_hold` and a time-range exclusion constraint to reject overlapping reservations. The hold is created with the caller's JWT context and expires after the configured hold period.
- Shared seat claims use a unique seat key and expiring hold data in `app_booking_seats` to prevent two active claims for the same seat.
- Event and tournament registration RPCs lock the target row, check capacity, apply the increment, and insert a registration in one transaction. An idempotency key unique per customer makes retries return the existing result.
- Payment RPCs record orders, verified payments, and webhook events idempotently. Application-side signature verification is paired with database-side status and uniqueness rules.

Use a transaction or one database RPC for operations that update multiple related records. A sequence of independent API writes can partially succeed under network failure.

## RLS and grants

RLS is enabled on the newer tables created or configured by the v3 migration. Policies cover public catalog visibility, a user's own registrations, admin reads, and selected organization-member visibility. Grants are separately applied to limit which tables browser roles can access.

RLS policies protect direct browser access. They do not constrain a server request made with the secret/service-role client, because that client bypasses RLS. For every privileged API query, validate the authenticated caller and scope the query to that caller's profile, organization membership, or authorized venue. SQL security-definer functions must have a fixed `search_path`, explicit checks, and narrow execute grants.

## Schema change workflow

1. Add a timestamped SQL migration under `supabase/migrations/`.
2. Make it safe to apply to the existing schema; include constraints, indexes, grants, and RLS policies with the new objects.
3. Update shared DTOs and API/frontend consumers in the same change where practical.
4. Apply locally or to a development Supabase project, inspect migration output, then promote through the normal database release path.
5. Update this data map when a table, relationship, or source-of-truth decision changes.
