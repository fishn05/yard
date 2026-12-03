# Implementation tickets

18 atomic tickets ordered by dependency, matching the feature-based architecture in [architecture.md](./architecture.md).

## 1. Database and infrastructure

1. **Docker Compose and env setup**
   - `docker-compose.yml` (`postgres:16-alpine`, `TZ=Asia/Manila`, `PGTZ=Asia/Manila`, init scripts mounted)
   - `.env.example` and `.env.local` template
   - `db:up`, `db:down`, and `db:reset` scripts in `package.json`
2. **PostgreSQL schema (`db/schema.sql`)**
   - Tables: `suppliers`, `venues`, `equipment_items` (`service_cities`, `unit_label`, `min_order_quantity`), `bookings`
   - Constraints: exclusive-arc `CHECK` on `bookings`, `total_centavos = subtotal_centavos + commission_centavos`
   - Indexes: partial unique index on `(venue_id, event_date)` for confirmed bookings, equipment stock index, GIN index on `service_cities`
3. **Metro Cebu seed data (`db/seed.sql`)**
   - Metro Cebu suppliers (`Cebu City`, `Mandaue`, `Lapu-Lapu`, `Talisay`)
   - ~6 venues and ~6 equipment items across `chairs`, `tents`, `sound`, `lighting`
   - Pre-set `YRD-DEMO-*` bookings relative to `CURRENT_DATE`

## 2. Shared foundation

4. **Next.js config and Postgres pool**
   - Disable `cacheComponents` and `partialPrefetching` in `next.config.ts`
   - Add `src/shared/db/pool.ts` singleton `pg.Pool`
5. **Shared constants, formatting, and validation**
   - `src/shared/lib/constants.ts` (Metro Cebu cities, equipment categories, 10% commission rate)
   - `src/shared/lib/format.ts` (PHP centavos formatter, date label helpers)
   - `src/shared/lib/validation.ts` (UUID, `YYYY-MM-DD`, and `searchParams` sanitizers)
6. **App shell and `GET /api/health`**
   - `src/shared/components/SiteHeader.tsx` and `SiteFooter.tsx` wired into `src/app/layout.tsx`
   - `src/app/api/health/route.ts` running `SELECT 1`
7. **Local SVG listing assets**
   - Static SVG illustrations in `public/images/` for all seeded Metro Cebu venues and equipment items

## 3. Landing and venues feature

8. **Landing page (`/`)**
   - "What do you need?" with equal cards for Venue only, Equipment only, and Both (`flow=both`)
9. **Venues data layer (`src/features/venues/`)**
   - `types.ts`, `queries.ts` (`listVenues`, `getVenueBySlug`, booked dates, unavailable count), and `index.ts`
10. **Venues search page (`/venues`)**
    - `VenueCard`, `VenueFilters` (date, city, min guests), `DemoDateChips`, and muted unavailable count
11. **Venue detail page (`/venues/[slug]`)**
    - `VenueDetails` with amenities, capacity, supplier info, and booked-dates preview

## 4. Equipment feature

12. **Equipment data layer (`src/features/equipment/`)**
    - `types.ts`, `queries.ts` (`listEquipment` with `service_cities` GIN filter and stock calculation, `getEquipmentBySlug`), and `index.ts`
13. **Equipment search page (`/equipment`)**
    - `EquipmentCard`, `EquipmentFilters` (date, delivery city, category, quantity), and `DemoDateChips`
14. **Equipment detail page (`/equipment/[slug]`)**
    - `EquipmentDetails` showing `unit_label`, `min_order_quantity`, and per-date remaining stock

## 5. Bookings and demo controls

15. **Booking validation and creation API (`POST /api/bookings`)**
    - `src/features/bookings/validation.ts` (UUID, past-date in `Asia/Manila`, `min_order_quantity`)
    - Transactional `FOR UPDATE` insert returning `201` / `400` / `404` / `409`
16. **Shared booking form (`BookingRequestForm`)**
    - Client form with live subtotal + 10% commission breakdown, wired into `/venues/[slug]` and `/equipment/[slug]`
17. **Booking confirmation and handoffs (`/booking/confirmation`)**
    - `ConfirmationView` with booking reference, "Next: Browse Equipment" (`Both` flow carrying `date` and `city`), and "Book more equipment for this date"
18. **Demo bookings list, cancel, and reset**
    - `/bookings` (`DemoBookingsList`), `PATCH /api/bookings/[ref]/cancel`, and `POST /api/demo/reset` wired to the header button
