# API contracts

All request payloads and URL `searchParams` (`date`, `city`, `guests`, `category`, `qty`) are validated before hitting Postgres (`src/features/bookings/validation.ts` for booking payloads and `src/shared/lib/validation.ts` for shared UUID, date, and query helpers), so malformed inputs return `400` instead of raw `22P02` database syntax errors.

## `POST /api/bookings`

Creates a confirmed booking for a venue or equipment item inside a Postgres transaction.

Request body (`application/json`):

```json
{
  "listingType": "venue | equipment",
  "listingId": "uuid",
  "eventDate": "YYYY-MM-DD",
  "quantity": 1,
  "organizerName": "string",
  "organizerCompany": "string (optional)",
  "organizerEmail": "string",
  "organizerPhone": "string",
  "notes": "string (optional)"
}
```

Validation rules:
- `listingType` is `'venue'` or `'equipment'`
- `listingId` is a valid UUID
- `eventDate` matches `YYYY-MM-DD` and is on or after `CURRENT_DATE` in `Asia/Manila`
- `quantity` is an integer `>= 1` (forced to `1` for venues, and at least `min_order_quantity` for equipment)
- `organizerName`, `organizerEmail`, and `organizerPhone` are non-empty strings

Responses:
- `201`: `{ "booking": BookingSummary }`
- `400`: `{ "error": "..." }` for missing fields, bad UUIDs, invalid dates, or past dates
- `404`: `{ "error": "Listing not found." }`
- `409`: `{ "error": "This venue is already booked on the selected date." }` or `{ "error": "Only N unit(s) available on YYYY-MM-DD." }`
- `500`: `{ "error": "Unable to submit booking right now." }`

## `PATCH /api/bookings/[ref]/cancel`

Marks a confirmed booking as cancelled (`UPDATE bookings SET status = 'cancelled' WHERE booking_reference = $1 AND status = 'confirmed'`), freeing the venue date or equipment units right away.

Returns `200` with `{ "booking": BookingSummary }`, `404` if the reference is missing or already cancelled, or `400` if the reference format is invalid.

## `POST /api/demo/reset`

Demo-only endpoint behind the header's Reset Demo button. Deletes every row in `bookings` where `booking_reference NOT LIKE 'YRD-DEMO-%'` to restore the seeded calendar. Returns `200` `{ "ok": true }` or `500` on error.

## `GET /api/health`

Runs `SELECT 1` against Postgres to verify local setup. Returns `200` `{ "ok": true, "db": "connected" }` or `503` `{ "ok": false, "db": "unreachable" }`.
