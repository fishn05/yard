Yard — B2B Event Space + Equipment Rental Marketplace
Problem
Event organizers need both a venue and equipment (chairs, tents, sound, etc.) for their events, but have to search separate platforms and manage two unrelated booking processes for one event.
Insight
The rental market is segmented by product type (space vs. equipment), not by what the customer is trying to do (host an event). Organizers end up doing the platform-switching work themselves.
Solution
Yard is a single platform hosting two independent marketplaces — venue rentals and equipment rentals. Organizers can enter through either one, in any order, depending on what they already have:
Need a venue AND equipment → book a venue, then separately browse equipment
Already have a venue (own space, or booked elsewhere) → skip straight to browsing equipment
No auto-matching or bundling — each marketplace works independently, but living under one platform removes the need to jump between separate sites.
Core idea in one line: "One platform for everything your event needs — venues and equipment, searched separately, booked wherever you're starting from."
Target Users
Suppliers: venues, equipment rental businesses
Buyers: event organizers/planners
Core Features (MVP)
Venue Listings: photo, price, capacity, location, amenities
Equipment Listings: photo, price, category (chairs, tents, sound, lighting), quantity available, location
Search & Filter (separate per category):
Venue: date, location, guest count
Equipment: date, location, category, quantity needed
Availability check: shows only what's free on selected dates (pre-set mock calendar data)
Booking flow: select item → submit request → confirmation screen (shared flow, reused for either category — no real payment processing)
User Flow
Landing → "What do you need?"
 ├── Venue only        → Search/Filter → Listing → Book → Confirmation
 ├── Equipment only     → Search/Filter → Listing → Book → Confirmation
 └── Both               → Venue flow → (done) → Equipment flow → Confirmation
Entry points are equal — not a forced step 1/step 2 wizard. A user with a venue already can skip straight to equipment.
Market Gap (one line)
Existing PH platforms (Rentolab, Venuerific) each specialize in only one category — venues OR equipment — none put both under one roof, so organizers still have to manage two separate platforms for one event.
Sustainability Angle
Reduces the need for organizers/venues to buy and store their own equipment
Maximizes use of idle venues/equipment instead of driving new production
Revenue Model
Commission per booking.
Demo Scope
Mock data for ~5-6 venues and ~5-6 equipment items
Two independent search paths → filtered results → mock booking confirmation
No real accounts, payments, or backend database — static/sample data only
Out of Scope (MVP)
Bundle/matching logic between venues and equipment
Real accounts/auth, payment processing
Real-time calendar sync
Reviews/ratings, messaging, supplier dashboards

