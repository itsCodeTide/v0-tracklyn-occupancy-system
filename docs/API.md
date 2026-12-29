# Tracklyn v3 REST API Reference

Interactive OpenAPI / Swagger UI is served automatically by the NestJS backend at:

```text
GET /api/docs
```

## Endpoint Groups

| Module | Base Path | Key Endpoints |
|---|---|---|
| Health | `/health` | `GET /health` |
| Auth | `/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /forgot-password`, `POST /logout`, `GET /me`, `PATCH /profile` |
| Roles & Permissions | `/roles`, `/permissions` | `GET /roles`, `GET /permissions` |
| Users | `/users` | `GET /users`, `PATCH /users/:id` |
| Admin | `/admin` | `GET /dashboard`, `GET /users`, `GET /analytics`, `GET /audit-logs`, `GET /settings`, `PATCH /settings` |
| Businesses | `/businesses` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `POST /:id/members`, `DELETE /:id` |
| Venues | `/venues` | `GET /`, `GET /:idOrSlug`, `POST /`, `PATCH /:id`, `POST /:id/stations`, `DELETE /:id` |
| Gamezones | `/gamezones` | `GET /`, `GET /:idOrSlug`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Gaming Cafes | `/cafes` | `GET /`, `GET /menu/verified`, `GET /:idOrSlug`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| Events | `/events` | `GET /`, `GET /:idOrSlug`, `POST /`, `PATCH /:id`, `POST /:id/register`, `GET /:id/attendees`, `DELETE /:id` |
| Tournaments | `/tournaments` | `GET /`, `GET /:idOrSlug`, `POST /`, `PATCH /:id`, `POST /:id/register`, `GET /:id/participants`, `POST /:id/results`, `DELETE /:id` |
| Bookings | `/bookings` | `POST /`, `GET /my`, `GET /`, `GET /:id`, `PATCH /:id/cancel`, `PATCH /:id/status`, `POST /expire-holds` |
| Availability | `/availability` | `GET /`, `GET /:venueId?date=YYYY-MM-DD` |
| Payments | `/payments` | `GET /`, `POST /create`, `POST /verify`, `POST /webhook`, `GET /:id`, `POST /:id/refund` |
| Reviews | `/reviews` | `GET /:venueId`, `GET /`, `POST /`, `PATCH /:id/moderate` |
| Notifications | `/notifications` | `GET /`, `PATCH /read-all`, `PATCH /:id/read`, `POST /broadcast` |
| Favorites | `/favorites` | `GET /`, `POST /`, `DELETE /:venueId` |
| Occupancy | `/occupancy` | `GET /:venueId`, `GET /:venueId/history`, `POST /:venueId/check-in`, `POST /:venueId/sensor` |
| Uploads | `/uploads` | `POST /:bucket` (`venue-images`, `cafe-images`, `event-posters`, `avatars`) |
| Analytics | `/analytics` | `GET /platform?days=30` |

