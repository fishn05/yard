# Yard implementation

The approved draft is implemented in the current Next.js app. Start the existing PostgreSQL service with `docker compose up -d postgres`, then `npm run dev`.

## Routes

- `/map`: venue and equipment discovery, with search and filters above the result list.
- `/venues/[slug]` and `/equipment/[slug]`: listing details, optional policies and monthly availability.
- `/businesses/[id]`: searchable public business catalog, chosen contacts and hours.
- `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password`, `/reset-password`: cookie sessions, single-use email links and recovery.
- `/saved`, `/requests`, `/requests/new`, `/requests/[ref]`, `/account`: organizer activity, quote acceptance, changes, cancellation and updates.
- `/host/profile`, `/host/listings`, `/host/listings/new`, `/host/listings/[id]/edit`, `/host/dashboard`, `/host/requests/[ref]`, `/host/availability`, `/host/records`: business setup, publishing, requests, inventory and direct-booking records.
- `/privacy`, `/terms`: product-specific policies matching the implemented behavior.

Old venue and equipment indexes preserve their query context and redirect to the map. Old booking pages redirect to My requests. Unauthenticated legacy booking/host/reset API endpoints return HTTP 410; they cannot bypass the authenticated workflow.

## Persistence and authorization

`/api/yard` validates commands with Zod and uses server-side opaque, hashed sessions in an HttpOnly cookie. Passwords use salted scrypt. Only an organizer or the receiving business owner can read a request. Only the owner can quote or edit its business and listings; only the organizer can accept. Authentication attempts are limited by email/action. Quote acceptance checks the reviewed version, expiry, stock, capacity and delivery coverage.

The `yard_workspace` PostgreSQL row stores accounts, sessions, businesses, listings, requests, notifications and email jobs. PostgreSQL transaction/row locks serialize stock changes and prevent two accepted quotes from oversubscribing inventory. The initial catalog continues to use the existing catalog repository; workspace listing changes merge over it. Published workspace listings appear immediately on the map and storefront. The curated home catalog is cached separately; mutations and acceptance are uncached.

Without `DATABASE_URL`, development uses `.data/workspace.json` with serialized atomic writes. Production requires PostgreSQL. No production write silently falls back to fixture or session storage. The development file store is for one local process only.

Pending requests and unaccepted quotes reserve nothing. Confirmed and completed bookings count toward their event date. Revisions keep the current reservation and accepted price until the replacement quote succeeds. Declining a revision leaves the original confirmed booking. Blocks cannot overlap already reserved stock. Cancellation releases stock and records the update. Direct bookings require a verified organizer account and create only one reservation; acknowledgment does not reserve again.

## Email configuration

Set `APP_URL` to the public origin, `RESEND_API_KEY` to a sending API key and `MAIL_FROM` to a verified sender. Verification and recovery use 30-minute single-use links. Reset revokes existing sessions. Return destinations are carried into the emailed link, including a pending save or request review.

Local development displays a clearly labeled verification/reset link when email is unconfigured. Production reports unavailable email delivery instead of pretending an email was sent.

Booking updates are recorded in-app and queued durably for email. The response schedules a delivery attempt without delaying the form. Failed jobs remain queued; subsequent activity retries them. For delivery while the site is quiet, configure a periodic POST to `/api/mail/retry` with `Authorization: Bearer <MAIL_WORKER_SECRET>`. This worker route is disabled until that secret is configured. Provider idempotency keys prevent immediate duplicate sends; unresolved provider failures remain queued.

## Commercial and content decisions

Yard does not collect rental payments, delivery charges or refunds. Commission rate, basis and settlement are unconfigured; no fee is charged or added to customer totals. Direct records are self-reported and do not detect unreported external bookings. Policy text describes the current service; business operating details and final launch legal review remain the owner’s responsibility.

Initial catalog businesses, reviews and contact details are sample content. Real stock photographs are placeholders with provenance in `DESIGN.md`. Businesses can supply their own real photo URL and optional exact coordinates for map pins.

## Verification

`npm test` covers scope enforcement, no holds for pending/quoted requests, concurrent acceptance, amendment replacement, cancellation, idempotent saves, expiry and recovery/session revocation. Browser verification covers signup and verification, business setup, listing publication, organizer request, business quote, organizer acceptance and cancellation with real PostgreSQL persistence. Use `npm run lint`, `npx tsc --noEmit`, and `npm run build` for project checks.

Build tooling note: in this managed workspace, the installed Turbopack production CSS-loader subprocess failed with `binding to a port: Operation not permitted`, including the escalated run. A webpack fallback also failed inside the installed Next.js/TypeScript build integration. Development rendering, TypeScript, lint and workflow checks are verified separately; the production build is not marked passed.
