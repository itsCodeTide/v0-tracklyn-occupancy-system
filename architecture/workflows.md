# Core Workflows

## Sign-in and profile synchronization

1. The browser signs up or signs in through Supabase Auth, or starts Google OAuth. Supabase returns a session and JWT.
2. A database trigger creates or updates `public.profiles` and `public.user_preferences`. New profiles receive the `CUSTOMER` role; OAuth metadata can populate the name and avatar.
3. The frontend attempts `POST /auth/sync-profile` through NestJS to persist authoritative provider/profile metadata. If that API call is unavailable, the current client has a limited self-update fallback protected by RLS.
4. The frontend reads the profile and account records and puts view state in Zustand. The database remains authoritative.

## Station booking and payment

```mermaid
sequenceDiagram
  participant Customer
  participant Web as Next.js
  participant API as NestJS API
  participant DB as Supabase PostgreSQL
  participant Pay as Razorpay

  Customer->>Web: Select station and time
  Web->>API: POST /bookings with JWT + idempotency key
  API->>DB: User-scoped create_booking_hold RPC
  DB->>DB: Check overlap and create expiring hold
  DB-->>API: Booking reference and amount
  API-->>Web: Pending-payment booking
  Web->>API: POST /payments/create with booking ID
  API->>DB: Check ownership, status, and hold expiry
  API->>Pay: Create provider order
  Pay-->>API: Razorpay order ID
  API->>DB: Record order
  API-->>Web: Public key + order details
  Web->>Pay: Complete checkout
  Pay-->>Web: Payment result + signature
  Web->>API: POST /payments/verify
  API->>API: Verify HMAC signature
  API->>DB: Idempotently record verified payment and booking state
  API-->>Web: Verified result
```

If the customer abandons checkout, the hold expires or can be cancelled. Do not treat the browser's payment callback as proof of payment; the API verifies the provider signature, and webhook processing provides a second provider-to-server notification path.

## Event registration

1. The frontend loads a published event and active ticket tier.
2. The customer submits quantity, ticket ID, and an idempotency key to `POST /events/:id/register`.
3. NestJS verifies identity and input, then invokes `register_for_event_atomic`.
4. The database locks the event and ticket rows, checks deadline and capacity, updates sold/registered counts, and inserts a registration atomically.
5. Free registration is confirmed immediately. Paid registration remains pending payment for the payment workflow.

## Tournament registration

The flow mirrors event registration. `register_for_tournament_atomic` locks the tournament, checks deadline and remaining slots, prevents a duplicate active entry, optionally creates a team, and inserts a participant. A customer-scoped idempotency key makes a retried request safe.

## Occupancy updates

- Public pages call `GET /occupancy/:venueId` for a current reading and source label.
- Staff submit a check-in count through an authenticated role-restricted endpoint. The API updates `venues.current_occupancy` and appends an `occupancy_snapshots` row.
- A sensor can submit to the sensor endpoint only with the configured sensor API key. Store device identity where available.
- Historical charts read snapshots. Consumers should retain and display the source so an estimate is not presented as a sensor measurement.

## Admin and venue operations

Admin UI actions use authenticated API calls for many business operations. The API resolves the actor's role and organization memberships, applies permission and resource-scope checks, writes the change, and records audit information for supported operations. Some older admin screens still call Next.js route handlers, so audit coverage and authorization logic can differ by endpoint; review both surfaces when changing admin behavior.
