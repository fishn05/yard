# API contracts

This is the target contract for the separate layout, integration, and backend tickets. It describes planned behavior, not a claim that the endpoints are already implemented. Layouts use sample props; integration uses contract fixtures until the real API is available. Production data comes from PostgreSQL.

Validate all payloads and query parameters before SQL. Invalid UUIDs, real calendar dates, positive integers, and unsupported filters return `400`, without exposing database errors. Event dates use Asia/Manila. All JSON money fields are integer centavos. Safe unexpected failures return `500` with `{ "error": "Unable to complete request right now." }`.

## Read endpoints

| Endpoint | Query | Response |
| --- | --- | --- |
| `GET /api/venues` | Optional `date`, `city`, `guests` | `{ "venues": VenueSummary[] }` |
| `GET /api/venues/[slug]` | None | `{ "venue": VenueDetail }` |
| `GET /api/equipment` | Optional `date`, `city` (delivery city), `category`, `qty` | `{ "equipment": EquipmentSummary[] }` |
| `GET /api/equipment/[slug]` | Optional `date` | `{ "equipment": EquipmentDetail }` |
| `GET /api/bookings` | `status=all|confirmed|cancelled`, defaults to `all` | `{ "bookings": BookingSummary[] }` |
| `GET /api/bookings/[ref]` | None | `{ "booking": BookingSummary }` |

Lists return `200`, including empty arrays. Missing slugs/references return `404`. Lists use stable ordering (catalog by name/id, bookings by newest createdAt/id). The homepage uses the catalog endpoints without availability filters. `flow=both` is navigation context and does not change database semantics.

- `VenueSummary`: `id`, `slug`, `name`, `city`, `imageUrl`, `capacity`, `pricePerDayCentavos`. A date-filtered list excludes confirmed reservations for that date; guests means minimum capacity.
- `VenueDetail`: summary fields plus `description`, `address`, `amenities` (string array), `supplier` (`id`, `name`, `contactEmail`), `bookedDates` (YYYY-MM-DD array of confirmed reservations).
- `EquipmentSummary`: `id`, `slug`, `name`, `city` (dispatch hub), `imageUrl`, `category`, `serviceCities`, `unitLabel`, `minOrderQuantity`, `quantityTotal`, `pricePerUnitCentavos`, `remainingQuantity`. Remaining quantity is `null` without a date; otherwise total minus confirmed reserved units. Search city matches delivery coverage; qty filters remaining stock when a date is supplied and total stock otherwise. Omitted qty does not exclude items based on minimum order; booking validation enforces each item's minimum.
- `EquipmentDetail`: summary fields plus `description` and `supplier` (same shape as above).
- `BookingSummary`: `reference`, `listingType` (`venue` or `equipment`), `listingId`, `listingSlug`, `listingName`, `imageUrl`, `city` (venue location or equipment delivery city), `eventDate`, `quantity`, `guestCount` (venue integer, otherwise null), `deliveryCity` (equipment string, otherwise null), `organizerName`, `organizerEmail`, `organizerPhone`, nullable `organizerCompany`/`notes`, `status`, `subtotalCentavos`, `commissionCentavos`, `totalCentavos`, `createdAt` (ISO timestamp). Confirmation URLs are `/bookings/[reference]`.

These booking reads use the shared demonstration dataset. They do not provide authenticated private customer history; accounts are outside the current project scope.

## `POST /api/bookings`

Creates a confirmed booking for a venue or equipment item inside a Postgres transaction.

Request body (`application/json`):

```json
{
  "listingType": "venue | equipment",
  "listingId": "uuid",
  "eventDate": "YYYY-MM-DD",
  "quantity": 1,
  "guestCount": 80,
  "deliveryCity": null,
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
- Venue `guestCount` is a positive integer within capacity; equipment `deliveryCity` must be in the item's service cities. Persist both fields for reconstructing confirmations. The irrelevant field may be omitted or null.
- Validate email format. Calculate prices and a 10% fee on the server, rounding the fee to the nearest centavo. Client totals never determine persisted prices.

Responses:
- `201`: `{ "booking": BookingSummary }`
- `400`: `{ "error": "..." }` for missing fields, bad UUIDs, invalid dates, or past dates
- `404`: `{ "error": "Listing not found." }`
- `409`: `{ "error": "This venue is already booked on the selected date." }` or `{ "error": "Only N unit(s) available on YYYY-MM-DD." }`
- `500`: `{ "error": "Unable to submit booking right now." }`

## `PATCH /api/bookings/[ref]/cancel`

Marks a confirmed booking as cancelled (`UPDATE bookings SET status = 'cancelled' WHERE booking_reference = $1 AND status = 'confirmed'`), freeing the venue date or equipment units right away.

Returns `200` with `{ "booking": BookingSummary }`, including repeated cancellation of an already cancelled reservation. Returns `404` for an unknown reference or `400` for an invalid reference format. Availability derives from confirmed reservations, so repeating cancellation cannot restore stock twice.

## `POST /api/demo/reset`

Local/demo-only endpoint, available only when explicitly enabled. Transactionally remove newly created demo reservations and restore all seeded reservations and their original statuses. Removing non-seed rows alone is insufficient because a demo may cancel a seeded reservation. Keep catalog data intact. Returns `200` `{ "ok": true }`, `404` when disabled, or `500` on failure. A UI reset button is not required by the backend ticket.

## `GET /api/health`

Runs `SELECT 1` against Postgres to verify local setup. Returns `200` `{ "ok": true, "db": "connected" }` or `503` `{ "ok": false, "db": "unreachable" }`.
