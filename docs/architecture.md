# Architecture and setup

## Overview and scope

Yard is a B2B rental marketplace for Metro Cebu that puts two separate verticals under one roof: venues (pavilions, lofts, gardens, function halls, studios) and event equipment (chairs, tents, sound/PA, lighting).

Organizers can enter through either category, or start with both. There is no bundling and no auto-matching. If someone already has a venue, they jump straight to equipment. If they need both, they book a venue first and carry their date and city into equipment search without being locked into a package.

Deliberately out of scope for the MVP: accounts and auth, payment processing, external calendar sync, reviews, messaging, and supplier dashboards.

## Tech stack and tooling

The app runs on Next.js 16 (App Router, `src/` directory) with TypeScript and Tailwind CSS. Visually, aim for a calm editorial B2B look: warm off-white and stone surfaces, deep forest and slate accents, and clean listing cards. Listing photos live locally as SVGs or static images in `public/images/` so the demo never breaks offline.

Linting uses `oxlint` with `@cloudflare/oxlint-config` in `oxlint.config.ts`.

For persistence, we run PostgreSQL (`postgres:16-alpine`) through Docker Compose with `DATABASE_URL` in `.env.local`, and query it directly using `pg` and raw SQL (`db/schema.sql`, `db/seed.sql`). Skipping an ORM keeps the schema, constraints, and transactional locks explicit and easy to inspect.

### Next.js 16 `cacheComponents`

The default Next.js 16 template turns on `cacheComponents: true` and `partialPrefetching: true` in `next.config.ts`, which breaks `export const dynamic = 'force-dynamic'`. Turn both off in `next.config.ts`. Every search, detail, and confirmation page reads live Postgres data, and disabling `cacheComponents` avoids wrapping every `searchParams` read in `<Suspense>` just to satisfy static prerendering.

## Frontend folder structure (feature-based)

Keep `src/app/` thin. Route files (`page.tsx`, `layout.tsx`, `api/**/route.ts`) only wire URL params, layouts, and HTTP responses to code inside `src/features/` and `src/shared/`.

```
src/
├── app/                          # Thin App Router pages and API route handlers
│   ├── page.tsx
│   ├── venues/
│   ├── equipment/
│   ├── booking/confirmation/
│   ├── bookings/
│   └── api/
├── features/                     # Domain slices (UI, queries, validation, types)
│   ├── venues/
│   │   ├── components/           # VenueCard, VenueFilters, VenueDetails
│   │   ├── queries.ts
│   │   ├── types.ts
│   │   └── index.ts
│   ├── equipment/
│   │   ├── components/           # EquipmentCard, EquipmentFilters, EquipmentDetails
│   │   ├── queries.ts
│   │   ├── types.ts
│   │   └── index.ts
│   └── bookings/
│       ├── components/           # BookingRequestForm, ConfirmationView, DemoBookingsList
│       ├── queries.ts
│       ├── validation.ts
│       ├── types.ts
│       └── index.ts
└── shared/                       # Cross-cutting primitives used by 2+ features
    ├── db/
    │   └── pool.ts               # pg Pool singleton
    ├── components/               # SiteHeader, SiteFooter, DemoDateChips
    └── lib/
        ├── constants.ts          # Metro Cebu cities, categories, commission rate
        ├── format.ts             # PHP centavos and date formatting
        └── validation.ts         # UUID, date, and searchParams helpers
```

Boundary rules:
- `src/app/**` imports from `src/features/**` and `src/shared/**`.
- Features import from `src/shared/**` and their own files. Cross-feature imports (such as venue/equipment detail views rendering `BookingRequestForm`) go through the target feature's `index.ts`.
- `src/shared/**` never imports from `src/features/**` or `src/app/**`.

## Localization, timezone, and seed data

Everything is localized to Metro Cebu (`Cebu City`, `Mandaue`, `Lapu-Lapu`, `Talisay`) and priced in Philippine pesos (`₱`). All monetary columns store integer centavos (`price_per_day_centavos`, `price_per_unit_centavos`, and so on) to avoid floating-point drift.

Set `TZ=Asia/Manila` and `PGTZ=Asia/Manila` on the Postgres container in `docker-compose.yml` (`Asia/Manila` is the IANA timezone for all of the Philippines, including Cebu). Without that, `CURRENT_DATE` defaults to UTC and seeded dates or past-date checks will drift by a day in local time.

The seed file (`db/seed.sql`) should populate around 6 venues across Metro Cebu, 6 equipment items across `chairs`, `tents`, `sound`, and `lighting` (each with a `unit_label` and `service_cities`), and a handful of mock bookings (`YRD-DEMO-*`) offset from `CURRENT_DATE` so availability filtering works on day one.

## Developer scripts

Add these to `package.json` alongside `dev`, `build`, `start`, and `lint`:

```json
"db:up": "docker compose up -d",
"db:down": "docker compose down",
"db:reset": "docker compose down -v && docker compose up -d"
```
