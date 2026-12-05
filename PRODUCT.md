# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (Buyers):** Event organizers and planners in Metro Cebu who need a venue, event equipment, or both for an event.
- **Suppliers (Listings):** Local venues (pavilions, lofts, gardens, function halls, studios) and equipment rental businesses (chairs, tents, sound/PA, lighting) represented in the catalog.

## Product Purpose

Yard is a B2B rental marketplace for Metro Cebu that puts two independent verticals—event venues and event equipment—under one roof so organizers do not have to jump between separate platforms for one event. Success means an organizer can enter through either category in any order, filter by live date and city availability, and submit a booking request to confirmation.

## Positioning

Unlike single-category Philippine rental platforms (such as Rentolab for equipment or Venuerific for venues), Yard hosts both marketplaces in one place while keeping them unbundled. Organizers who already have a venue can skip straight to equipment, and organizers who need both can book a venue first and carry their event date and city into equipment search without forced packages or auto-matching.

## Operating Context

- **Geography & Currency:** Localized to Metro Cebu (`Cebu City`, `Mandaue`, `Lapu-Lapu`, `Talisay`), priced in Philippine pesos (`₱`), and operating in `Asia/Manila` timezone.
- **Entry Flows:** Three equal paths from the landing page: **Venue only** (`/venues`), **Equipment only** (`/equipment`), and **Both** (`/venues?flow=both` → venue booking confirmation → `/equipment?date=...&city=...&flow=both` with editable filters). Equipment confirmation also supports booking additional equipment for the same date and city.
- **Demo Controls:** Quick demo-date chips on search pages, an unauthenticated `/bookings` list with cancellation that immediately restores availability, and a header Reset Demo action (`POST /api/demo/reset`).

## Capabilities and Constraints

- **Venue Search & Detail:** Filter by single event date, city, and minimum guest count; view amenities, booked dates, and muted count of unavailable venues.
- **Equipment Search & Detail:** Filter by single event date, delivery city (`service_cities`), category (`chairs`, `tents`, `sound`, `lighting`), and quantity needed; view `unit_label`, `min_order_quantity`, and remaining stock per date.
- **Booking & Persistence:** Shared booking request form and confirmation screen (`YRD-...` reference) backed by PostgreSQL (`pg` raw SQL, integer centavos, transactional availability locks).
- **Out of Scope (MVP):** Bundling or auto-matching between venues and equipment, real user accounts/authentication, payment processing, external/real-time calendar sync, reviews/ratings, messaging, and supplier dashboards.

## Brand Commitments

- **Name:** Yard
- **Core Line:** "One platform for everything your event needs — venues and equipment, searched separately, booked wherever you're starting from."
- **Sustainability Angle:** Reduces the need for organizers and venues to buy and store their own equipment, and maximizes utilization of idle venues and equipment.
- **Offline-Safe Demo Assets:** Listing imagery is stored locally in `public/images/` so demos work without external network dependencies.
- **Figma Workspace:** Design comps and surfaces are embedded into `https://www.figma.com/design/LdGRnkbp9j46JQiJWro2uK/Untitled?node-id=0-1`.

## Evidence on Hand

- Product specification in `base-spec.md` and technical documentation in `docs/` (`architecture.md`, `database.md`, `routes-and-flows.md`, `api.md`, `tickets.md`).
- Seeded demo dataset covering ~6 Metro Cebu venues, ~6 equipment items, and `YRD-DEMO-*` bookings.
- No real customer testimonials, case studies, press, or live supplier accounts exist; future work must not fabricate them.

## Product Principles

1. **Equal, unforced entry points:** Let organizers start with venues, equipment, or both without a mandatory step-by-step wizard.
2. **Independent verticals, shared context:** Carry event date and city across flows (`flow=both`) while keeping venue and equipment selection unbundled.
3. **Honest live availability:** Surface only venues and equipment quantities that are genuinely available on the selected date and city.
4. **Metro Cebu clarity:** Keep pricing in PHP (`₱`), locations grounded in Metro Cebu, and demo assets self-contained.

## Accessibility & Inclusion

Target standard WCAG AA accessibility across all surfaces.
