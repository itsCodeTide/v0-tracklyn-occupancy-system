# Vercel deployment and integrations

## Deploy the application

1. Import the GitHub repository `itsCodeTide/v0-tracklyn-occupancy-system` in Vercel.
2. In **Settings > Git**, set Production Branch to `version-2` (or promote the `version-2` Preview deployment to the live domain). Use Root Directory `.` and the Next.js framework. `vercel.json` selects `npm ci` and `npm run build` and leaves Next.js route output detection enabled.
3. In Vercel Project Settings > Environment Variables, add values separately to Development, Preview, and Production as needed:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (server-only, newly rotated because the previous value was pasted in chat)
   - `NEXT_PUBLIC_APP_URL` set to the production domain configured for this Vercel project (use that same domain in Supabase Auth redirect settings)
4. Apply all SQL migrations using [Database setup](DATABASE-SETUP.md).
5. Set the Supabase Auth Site URL to your production domain and add `https://<your-production-domain>/**` to Redirect URLs. Configure Google under Supabase Auth Providers as explained in [Authentication and RBAC](AUTHENTICATION-RBAC.md).
6. Deploy. If the old Clerk `Missing secretKey` error remains, confirm this deployment is from `version-2` and Root Directory `.`, then redeploy with **Clear Build Cache** enabled. This source has no Clerk dependency or middleware.

### Check that the live domain is serving this branch

The current source build contains `/admin`, `/api/cafes`, and `/auth/callback`. If these paths return 404 on the live domain, Vercel is serving an older deployment or the wrong Git branch/root. Deploy commit `38fd1fc` or a later `version-2` commit and promote it to the live domain. Local production checks for `/admin`, `/cafe`, and `/login` return HTTP 200.

## Payments

For Razorpay test mode, configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID`. Keep both secrets server-only. `NEXT_PUBLIC_COMPANY_NAME` is optional. The public and server key IDs must match. Payment amounts come from the database; the browser cannot choose a price. Successful checkout verification and signed Razorpay webhooks reconcile payment state idempotently. Authorized payments are captured by the server before bookings are confirmed.

In Razorpay Dashboard, configure a webhook to `https://<your-production-domain>/api/payments/webhook` and subscribe to `payment.authorized`, `payment.captured`, `payment.failed`, and `order.paid`. Copy that webhook's secret into `RAZORPAY_WEBHOOK_SECRET`. Configure the test-mode webhook separately from the live-mode webhook. Verify the complete test flow with Razorpay test credentials before switching to live keys.

## Redis

In Vercel Marketplace, install Redis or Upstash Redis and connect it to the project environments. The integration supplies `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`; the admin API uses these for request rate limiting. Keep both server-only. The limiter is disabled if the values are absent.

## Kafka

Vercel Functions do not host a persistent Kafka broker. Use a managed Kafka service with a Kafka REST Proxy. Set these server-only values:

- `KAFKA_REST_PROXY_URL`
- `KAFKA_REST_USERNAME`
- `KAFKA_REST_PASSWORD`
- `KAFKA_TOPIC` (for example `tracklyn-admin-events`)
- `CRON_SECRET` (long random value used to protect retry dispatch)

Admin actions are written to the Supabase integration outbox. The app attempts an immediate Kafka REST publish; failed sends remain queued. Retry queued events by calling `/api/ops/kafka/flush` with `Authorization: Bearer <CRON_SECRET>`. Configure Vercel Schedules or an external scheduler to call it. On Vercel Hobby, legacy cron jobs run at most daily, so use a suitable schedule/provider if events need faster retry. Kafka delivery is at least once; consumers should deduplicate by event `id`.

## API services and secret handling

The current Next.js API routes deploy as Vercel Functions in this project. There is no separate NestJS service. Google client credentials are entered in Supabase Auth provider settings, Redis credentials come from its Vercel Marketplace integration, and Kafka REST credentials come from your managed Kafka provider. Do not paste secrets in chat, source code, or `NEXT_PUBLIC_*` variables.

Full database and auth instructions: [Database setup](DATABASE-SETUP.md), [Authentication and RBAC](AUTHENTICATION-RBAC.md).
