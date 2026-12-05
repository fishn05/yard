# Database schema

Yard uses PostgreSQL 16 with raw SQL migrations (`db/schema.sql`) and seed data (`db/seed.sql`).

```
suppliers (1) ──< venues (N) ──────────┐
                                       ├──< bookings (N) [exclusive-arc CHECK]
suppliers (1) ──< equipment_items (N) ─┘
```

## Tables

### `suppliers`

Minimal B2B supplier records with no auth or password columns.

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | `TEXT` | `NOT NULL` |
| `business_type` | `TEXT` | `NOT NULL CHECK (business_type IN ('venue', 'equipment', 'both'))` |
| `contact_email` | `TEXT` | `NOT NULL` |
| `city` | `TEXT` | `NOT NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

### `venues`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `supplier_id` | `UUID` | `NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT` |
| `slug` | `TEXT` | `NOT NULL UNIQUE` |
| `name` | `TEXT` | `NOT NULL` |
| `description` | `TEXT` | `NOT NULL` |
| `city` | `TEXT` | `NOT NULL` |
| `address` | `TEXT` | `NOT NULL` |
| `capacity` | `INTEGER` | `NOT NULL CHECK (capacity > 0)` |
| `price_per_day_centavos` | `INTEGER` | `NOT NULL CHECK (price_per_day_centavos > 0)` |
| `amenities` | `TEXT[]` | `NOT NULL DEFAULT '{}'` |
| `image_url` | `TEXT` | `NOT NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

### `equipment_items`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `supplier_id` | `UUID` | `NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT` |
| `slug` | `TEXT` | `NOT NULL UNIQUE` |
| `name` | `TEXT` | `NOT NULL` |
| `description` | `TEXT` | `NOT NULL` |
| `category` | `TEXT` | `NOT NULL CHECK (category IN ('chairs', 'tents', 'sound', 'lighting'))` |
| `city` | `TEXT` | `NOT NULL` (dispatch hub) |
| `service_cities` | `TEXT[]` | `NOT NULL DEFAULT '{}'` (Metro Cebu delivery coverage) |
| `unit_label` | `TEXT` | `NOT NULL DEFAULT 'unit'` (e.g. `chair`, `tent`, `package`, `kit`, `set`) |
| `min_order_quantity` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK (min_order_quantity > 0 AND min_order_quantity <= quantity_total)` |
| `quantity_total` | `INTEGER` | `NOT NULL CHECK (quantity_total > 0)` |
| `price_per_unit_centavos` | `INTEGER` | `NOT NULL CHECK (price_per_unit_centavos > 0)` |
| `image_url` | `TEXT` | `NOT NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

### `bookings`

One booking table shared across both venue and equipment flows.

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `booking_reference` | `TEXT` | `NOT NULL UNIQUE` (e.g. `YRD-2026-XXXXXX`) |
| `venue_id` | `UUID` | `REFERENCES venues(id) ON DELETE RESTRICT` |
| `equipment_id` | `UUID` | `REFERENCES equipment_items(id) ON DELETE RESTRICT` |
| `event_date` | `DATE` | `NOT NULL` |
| `quantity` | `INTEGER` | `NOT NULL DEFAULT 1` |
| `guest_count` | `INTEGER` | required positive integer for venue bookings, null for equipment |
| `delivery_city` | `TEXT` | required non-empty delivery city for equipment bookings, null for venues |
| `status` | `TEXT` | `NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled'))` |
| `organizer_name` | `TEXT` | `NOT NULL` |
| `organizer_company` | `TEXT` | nullable |
| `organizer_email` | `TEXT` | `NOT NULL` |
| `organizer_phone` | `TEXT` | `NOT NULL` |
| `notes` | `TEXT` | nullable |
| `subtotal_centavos` | `INTEGER` | `NOT NULL CHECK (subtotal_centavos >= 0)` |
| `commission_centavos` | `INTEGER` | `NOT NULL CHECK (commission_centavos >= 0)` (10% platform fee) |
| `total_centavos` | `INTEGER` | `NOT NULL CHECK (total_centavos >= 0)` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

## Constraints and indexes

Every booking must point to either a venue or an equipment item, never both and never neither:

```sql
CHECK (
  (venue_id IS NOT NULL AND equipment_id IS NULL AND quantity = 1)
  OR
  (venue_id IS NULL AND equipment_id IS NOT NULL AND quantity >= 1)
)
```

Keep booking totals consistent at the database level:

```sql
CHECK (total_centavos = subtotal_centavos + commission_centavos)
```

Stop venue double-bookings with a partial unique index:

```sql
CREATE UNIQUE INDEX idx_bookings_venue_date_confirmed
  ON bookings (venue_id, event_date)
  WHERE venue_id IS NOT NULL AND status = 'confirmed';
```

Add supporting indexes for stock lookups and search filters:
- `idx_bookings_equipment_date_confirmed` on `(equipment_id, event_date) WHERE equipment_id IS NOT NULL AND status = 'confirmed'`
- `idx_venues_city_capacity` on `(city, capacity)`
- `idx_equipment_city_category` on `(city, category)`
- `idx_equipment_service_cities` (`GIN`) on `(service_cities)`

## Availability rules

A venue is free on `event_date` when no `confirmed` booking exists for `(venue_id, event_date)`.

Equipment availability on `event_date` is `quantity_total - COALESCE(SUM(quantity), 0)` across all `confirmed` bookings on that date. City filtering checks `$city = ANY(service_cities)` rather than the supplier's home city. Rental warehouses in Mandaue routinely deliver to Cebu City, Lapu-Lapu, and Talisay, and strict hub-city matching would hide most of the catalog during the `Both` handoff.

Booking creation runs inside a `BEGIN ... COMMIT` transaction. Lock the target `venues` or `equipment_items` row with `FOR UPDATE` before checking remaining stock and inserting, so concurrent requests cannot overbook.
