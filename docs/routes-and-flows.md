# Routes and user flows

All dynamic routes read directly from PostgreSQL on each request (`export const dynamic = 'force-dynamic'`).

## Route map

| Route | Purpose |
| --- | --- |
| `/` | Landing page ("What do you need?") with equal entry cards for Venue only, Equipment only, and Both (`flow=both`) |
| `/venues` | Venue search by single event date, city, and minimum guest count, plus quick demo-date chips (busy vs. open seeded dates) and a muted count of unavailable venues |
| `/venues/[slug]` | Venue details, amenities, booked dates, and the shared booking form |
| `/equipment` | Equipment search by single event date, delivery city (`service_cities`), category, and quantity needed, plus quick demo-date chips |
| `/equipment/[slug]` | Equipment details (`unit_label`, `min_order_quantity`), remaining stock per date, and the shared booking form |
| `/booking/confirmation` | Confirmation page (`?ref=YRD-...`) with context-aware next steps |
| `/bookings` | Unauthenticated demo bookings list pulled from Postgres, with a Cancel button on each booking that immediately reopens the date or stock |

## Entry points and handoffs

The landing page treats all three paths equally instead of forcing a multi-step wizard.

1. **Venue only** goes to `/venues` -> `/venues/[slug]` -> `/booking/confirmation`.
2. **Equipment only** goes straight to `/equipment` -> `/equipment/[slug]` -> `/booking/confirmation`.
3. **Both** starts at `/venues?flow=both`. Once the venue booking is confirmed, `/booking/confirmation` shows a "Next: Browse Equipment" link pointing to `/equipment?date=<event_date>&city=<city>&flow=both`. Both filters stay editable so the user is never boxed in.

On `/booking/confirmation` for an equipment booking, show a "Book more equipment for this date" link with `date` and `city` pre-filled. Organizers often need chairs plus sound or lighting for the same event, and this supports that flow without introducing a cart or bundle logic.

## Demo controls

The site header includes a Reset Demo button wired to `POST /api/demo/reset` and a link to `/bookings`. Combined with the quick demo-date chips on `/venues` and `/equipment`, a presenter can demonstrate live availability filtering, double-booking prevention, and cancellation without having to memorize seeded dates.
