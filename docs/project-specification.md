# YARD
## Project Specification
### Event Venue and Equipment Discovery and Booking Coordination System

**Document status:** Draft aligned with the current MVP and approved Figma designs.

This specification follows the requested chapter structure. Team members, assignments, and meeting schedules are marked as **to be confirmed** where information has not been provided.

---

# CHAPTER 1
## INTRODUCTION

Yard is a web application that helps event organizers discover venues and rental equipment across Metro Cebu. It connects organizers with local businesses through searchable listings, availability calendars, structured requests, and business quotations.

Yard supports booking coordination. Rental payments, delivery, setup, collection, and refunds are arranged directly between the organizer and the business.

### 1.1 Purpose of the Document

This document describes Yard’s scope, architecture, data requirements, user interfaces, security mechanisms, and development responsibilities.

It serves as a reference for developers, designers, testers, project stakeholders, and evaluators. It also distinguishes implemented functionality from decisions that remain open before public launch.

### 1.2 Overview of the System

Yard provides three starting points:

- **Venues:** Find an event space by location, date, and guest capacity.
- **Equipment:** Find rental items by category, service area, date, and quantity.
- **Plan both:** Confirm a venue, then carry the event date and city into equipment discovery.

Venue and equipment bookings remain independent. The platform does not require bundles or automatically match suppliers.

The main booking process is:

**Discover → Request → Receive quote → Accept quote → Recheck availability → Confirm**

### 1.3 Stakeholders and Intended Users

| Stakeholder | Role in the system |
|---|---|
| Event organizers | Discover listings, save options, submit requests, review quotes, and manage bookings. |
| Business owners | Maintain storefronts, publish listings, manage availability, and respond to requests. |
| Yard operators | Define platform policies, support users, and determine commercial arrangements. |
| Development team | Design, implement, test, document, and maintain the application. |
| Project evaluators | Assess the system against its requirements and intended outcomes. |

A single account may access an organizer workspace and a business workspace owned by that account.

### 1.4 Definitions and Acronyms

| Term | Definition |
|---|---|
| MVP | Minimum Viable Product: the initial usable version of Yard. |
| Listing | A published venue or equipment rental offering. |
| Request | An organizer’s inquiry for a specific listing, date, and event requirement. |
| Quote | The business’s proposed rental amount, delivery charge, terms, and expiry. |
| Confirmed booking | A request whose quote was accepted and whose availability check succeeded. |
| Stock | The total quantity of an equipment item available for rental. |
| API | Application Programming Interface. |
| ERD | Entity Relationship Diagram. |
| JSONB | PostgreSQL’s binary JSON storage format. |
| PHP | Philippine peso; monetary values are stored internally in centavos. |

---

# CHAPTER 2
## SYSTEM OVERVIEW

Yard brings venue and equipment discovery into one application while allowing businesses to retain control over their offerings and fulfilment arrangements.

### 2.1 Main Features and Goals

| Feature | Description |
|---|---|
| Map discovery | Browse venues and equipment with search, location, date, category, capacity, and quantity filters. |
| Listing details | View photographs, descriptions, rates, business information, and optional policies. |
| Availability calendar | Inspect available dates and remaining equipment quantities. |
| Business storefronts | Browse a business’s catalog, contacts, service areas, and published hours. |
| User accounts | Register, verify an email address, sign in, recover access, and sign out. |
| Saved items | Save listings and businesses for later consideration. |
| Request management | Submit requests and track replies, quotations, confirmations, and outcomes. |
| Business workspace | Create listings, send quotes, manage stock, and record fulfilment. |
| Booking changes | Request revisions while preserving an existing reservation until a replacement is accepted. |
| Notifications | Receive account updates and booking activity in the application, with email delivery when configured. |

The main goal is to help an organizer reach a clear agreement with a suitable business without confusing a request, quotation, reservation, or payment.

### 2.2 Key Problems the System Will Solve

1. **Fragmented discovery:** Organizers often search separately for venues and equipment.
2. **Unclear availability:** Supplier pages may not show whether a date or quantity is available.
3. **Incomplete inquiries:** Informal messages frequently omit dates, quantities, locations, or contact details.
4. **Unclear confirmation:** Users may mistake an inquiry or business reply for a confirmed reservation.
5. **Scattered supplier information:** Catalogs, contact details, and service areas may be difficult to find together.
6. **Inventory conflicts:** Multiple organizers may attempt to reserve the same date or stock.

### 2.3 Benefits of the Users

**Organizers** can compare options, retain event details across screens, review final charges before accepting, and track each business arrangement.

**Business owners** receive structured event requirements, maintain a public catalog, publish their own terms, and manage availability from a dedicated workspace.

**Yard operators** gain a foundation for a local discovery platform and a potential booking-based revenue model. Commission rules remain subject to a separate commercial decision.

---

# CHAPTER 3
## DESIGN CONSIDERATIONS

The design prioritizes understandable booking states, accurate reservations, and a straightforward experience for both organizers and businesses.

### 3.1 Constraints

- Initial geographic coverage is Cebu City, Mandaue, Lapu-Lapu, and Talisay.
- Prices are displayed in Philippine pesos.
- Event-date validation follows the Asia/Manila timezone.
- Each request currently represents one listing and one event date.
- Yard does not process rental payments, deposits, deliveries, or refunds.
- Availability depends partly on businesses keeping their records current.
- Commission rates, calculation rules, and collection methods are not configured.
- Production account and booking persistence requires PostgreSQL.
- AI-generated imagery must not be used.
- Initial stock photographs are placeholders and must not be represented as photographs of the named sample businesses.

### 3.2 Assumptions and Dependencies

The system assumes that:

- Users have access to a supported browser and an internet connection.
- Organizers provide accurate event and contact information.
- Businesses publish accurate listing details and availability.
- Businesses record reservations arranged outside Yard when those reservations affect stock.
- Organizers and businesses coordinate fulfilment and payment directly.

Dependencies include the Next.js application runtime, PostgreSQL, map services, and an email provider for production verification, recovery, and email updates.

### 3.3 Design Goals and Priorities

1. **Correct reservations:** Confirmation must not exceed venue or equipment availability.
2. **Clear responsibilities:** Users must understand who quotes, accepts, fulfils, and receives payment.
3. **Preserved context:** Authentication and navigation must retain relevant event selections.
4. **Separation of workspaces:** Organizer activity and business management must remain distinguishable.
5. **Responsive usability:** Core tasks must work on desktop and mobile.
6. **Maintainability:** Shared validation, components, and design tokens should reduce inconsistent behavior.
7. **Accessible interaction:** Forms, controls, navigation, and status messages should support keyboard and assistive-technology use.

---

# CHAPTER 4
## SYSTEM ARCHITECTURE

Yard uses a modular monolithic architecture. Its interface, API endpoints, and business services operate within one Next.js application, with PostgreSQL providing persistent storage.

### 4.1 Architectural Design

```mermaid
flowchart TD
    U[Organizer or Business Owner] --> C[Browser Interface]
    C --> G[Next.js Route Handlers]
    G --> A[Application Services]
    A --> D[(PostgreSQL)]
    A --> Q[Persistent Email Queue]
    Q --> E[Email Provider]
    C --> M[Map Services]
```

The layers represent responsibilities within the application. Yard does not currently use a separate API gateway or independently deployed microservices.

### 4.2 Component Description and Interaction

#### 4.2.1 Client Layer

The client layer uses React and TypeScript to render pages, collect input, display availability, and communicate with the API.

It includes discovery screens, calendars, authentication forms, request details, storefronts, and business management screens.

#### 4.2.2 Gateway Layer

Next.js route handlers form the API entry point.

They:

- Receive HTTP requests.
- Check the origin of mutation requests.
- Validate input.
- Read or update session cookies.
- Invoke application services.
- Return structured responses and appropriate status codes.

#### 4.2.3 Application Layer

Application services enforce the booking rules and permissions.

Responsibilities include authentication, listing ownership, request creation, quote versioning, availability checks, reservation changes, cancellation, and notification creation.

#### 4.2.4 Data Layer

PostgreSQL stores the application’s persistent state.

The current implementation combines the existing relational catalog with a transactional JSONB workspace containing accounts, business profiles, listings, requests, sessions, notifications, and email jobs.

Transactions and locks serialize reservation changes. A local file store is available for single-process development when no database is configured.

#### 4.2.5 Third-Party Service Layer

This layer is applicable to Yard.

| Service | Purpose |
|---|---|
| MapLibre GL JS | Displays the interactive map. |
| OpenFreeMap and OpenStreetMap-related services | Supply map tiles and geographic presentation data. |
| Resend, when configured | Delivers verification, recovery, and booking-update emails. |

Payment providers are outside the current MVP.

---

# CHAPTER 5
## DATA DESIGN

Yard’s data model connects user identities, businesses, listings, event requests, and reservation outcomes.

### 5.1 ER Diagram

The following is a **logical domain model**. It describes relationships rather than claiming that every entity currently has a separate database table.

```mermaid
erDiagram
    USER ||--o{ BUSINESS : owns
    BUSINESS ||--o{ LISTING : publishes
    USER ||--o{ REQUEST : submits
    LISTING ||--o{ REQUEST : receives
    REQUEST ||--o{ REQUEST_EVENT : records
    USER ||--o{ SESSION : maintains
    USER ||--o{ EMAIL_TOKEN : receives
    USER ||--o{ NOTIFICATION : receives
    USER }o--o{ LISTING : saves
    USER }o--o{ BUSINESS : saves
    LISTING ||--o{ AVAILABILITY_BLOCK : has
```

**Physical implementation:** Existing catalog tables provide baseline catalog data. The authenticated workflow currently stores its state in `yard_workspace.data`, a PostgreSQL JSONB document. Quotes and proposed revisions are embedded within request records.

### 5.2 Major Entities and Relationships

| Entity | Important information |
|---|---|
| User | Identifier, name, email, password hash, verification status, and saved-item identifiers. |
| Business | Owner, public name, description, contacts, city, service coverage, and optional hours. |
| Listing | Business, type, description, photograph, rate, capacity or stock, minimum order, and publication state. |
| Request | Organizer, listing, business, event date, quantity or guest count, location, contacts, notes, and status. |
| Quote snapshot | Rental amount, delivery amount, terms, expiry, event requirements, and version number. |
| Proposed revision | Requested date, quantity or guest count, message, and the quote version being revised. |
| Availability block | A listing, date, and quantity withheld from availability. |
| Session | Hashed session token, associated user, and expiry. |
| Email token | Hashed verification or recovery token, purpose, user, and expiry. |
| Notification/email job | Recipient, update content, destination link, and delivery state. |
| Request event | Timestamped record of a request or booking change. |

A request stores the current quote and a separate accepted quote snapshot when applicable. The current implementation does not maintain a complete archive of every historical quote body.

### 5.3 Data Flow

**Discovery**

1. The application loads published listings.
2. Search criteria filter the catalog.
3. The interface displays matching results and indicative availability.

**Request and quotation**

1. An authenticated, verified organizer submits event requirements.
2. Yard validates the request and checks current availability.
3. The request is stored without reserving stock.
4. The business sends a quote.
5. The organizer receives an update.

**Confirmation**

1. The organizer accepts a specific quote version.
2. Yard checks permissions, quote expiry, event requirements, and availability.
3. The reservation is confirmed within the transaction.
4. Both parties receive an update.

For equipment:

> Remaining quantity = total stock − reserved quantity − manually blocked quantity.

Pending requests and unaccepted quotes do not reduce remaining quantity.

Monetary amounts use integer centavos. For example, a ₱1,750 rental plus ₱500 delivery produces a ₱2,250 quote total, without an additional customer service fee.

---

# CHAPTER 6
## COMPONENT DESIGN

Components divide presentation, validation, business rules, persistence, and external communication into identifiable responsibilities.

### 6.1 Responsibilities

| Component | Responsibility |
|---|---|
| Discovery interface | Search and filter venues and equipment. |
| Listing interface | Present details, calendar availability, and request entry. |
| Storefront interface | Present a business’s catalog and public contacts. |
| Authentication module | Manage registration, verification, sessions, and recovery. |
| Request module | Create requests and display quotes, changes, and outcomes. |
| Business workspace | Manage profiles, listings, quotations, and inventory. |
| Validation module | Check input types, required values, dates, and supported categories. |
| Booking service | Enforce permissions, transitions, and reservation rules. |
| Persistence module | Read and write application state transactionally. |
| Notification module | Create in-app updates and queue email delivery. |

### 6.2 Inputs/Outputs

| Operation | Main inputs | Main outputs |
|---|---|---|
| Search | Mode, text, city, date, category, guests or quantity | Matching listings and map results |
| Registration | Name, email, password | Account and verification instructions |
| Request submission | Listing, date, requirements, location, contacts | Request reference and pending state |
| Quote submission | Request, rental amount, delivery amount, terms, expiry | Versioned quote |
| Quote acceptance | Request and reviewed quote version | Confirmation or availability conflict |
| Change request | Proposed event requirements and explanation | Pending revision |
| Cancellation | Confirmed booking reference | Cancelled state and released reservation |
| Availability update | Listing, date, blocked quantity | Updated availability |

### 6.3 Class or Sequence Diagrams

A sequence diagram is more suitable than a class diagram because the current implementation primarily uses functions, schemas, and React components.

```mermaid
sequenceDiagram
    actor O as Organizer
    actor B as Business Owner
    participant A as Yard Application
    participant D as PostgreSQL

    O->>A: Submit listing request
    A->>D: Store pending request without reservation
    B->>A: Send final quote
    A->>D: Store quote and version
    A-->>O: Quote ready
    O->>A: Accept reviewed quote version
    A->>D: Lock state and recheck availability
    alt Availability is sufficient
        A->>D: Confirm and reserve
        A-->>O: Booking confirmed
        A-->>B: Booking update
    else Availability has changed
        A-->>O: Show conflict and recovery options
    end
```

### 6.4 Description of Interfaces

| Interface | Purpose |
|---|---|
| `GET /api/yard` | Returns the public catalog and the authenticated user’s permitted workspace data. |
| `POST /api/yard` | Accepts validated commands for accounts, saves, businesses, listings, requests, quotes, and transitions. |
| `POST /api/mail/retry` | Processes queued email jobs when called with the configured worker secret. |
| Browser routes | Provide discovery, organizer, business, account, and policy screens. |

Legacy booking and host mutation endpoints are retired so they cannot bypass the authenticated request-and-quote workflow.

---

# CHAPTER 7
## USER INTERFACE DESIGN

The interface follows Yard’s approved blue design direction, with a white canvas, restrained borders, Poppins typography, and real photography.

### 7.1 Mockups or Wireframes of Key User Screens

Editable designs are available in the [blue drafting section](https://www.figma.com/design/LdGRnkbp9j46JQiJWro2uK/yard?node-id=102-732) and the [complete user-flow section](https://www.figma.com/design/LdGRnkbp9j46JQiJWro2uK/yard?node-id=131-837).

| Screen | Main content |
|---|---|
| Home | Venues, Equipment, and Plan both tabs with the original segmented search pill. |
| Map | Search and filters above the left results list; interactive map on the right. |
| Listing detail | Photograph, description, price, availability calendar, and request controls. |
| Business storefront | Searchable catalog, public contacts, coverage, and optional hours. |
| Request review | Selected listing, event requirements, contact details, and indicative amount. |
| Quote review | Final charges, terms, expiry, and acceptance controls. |
| My requests | Pending, quoted, confirmed, and concluded requests. |
| Business workspace | Customer requests, listings, availability, profile, and booking records. |
| Account | Updates, workspace navigation, recovery access, and account activity export. |

Availability calendars use square, border-only cells. Dates appear at the top left, with status or quantity below. Selected dates use a blue outline; unavailable dates use dashed borders.

### 7.2 Description of Main Interactions and Navigation

- Browsing is public; saving and request management require an account.
- Sign-in preserves the intended listing and event selections.
- Authentication returns the organizer to review without submitting automatically.
- Each listing has an independent request and quote.
- A business sends a quote; the organizer accepts it.
- Confirmation occurs only after the availability recheck succeeds.
- Proposed changes preserve an existing reservation until an accepted replacement succeeds.
- Cancellation releases the reservation and notifies both parties.
- A confirmed venue can lead to equipment discovery with its date and city retained.
- General business questions use public contact details rather than a separate free-text platform inquiry.

### 7.3 Notes on Accessibility/Responsiveness

The design targets accessible operation through:

- Labeled form controls.
- Visible keyboard focus.
- Semantic headings and navigation.
- Text descriptions for statuses.
- Error and loading messages.
- Availability indicators that do not rely solely on color.
- Responsive layouts without horizontal page overflow.
- A mobile switch between map and list views.

WCAG AA is a design target; formal conformance assessment remains a separate validation activity.

---

# CHAPTER 8
## SECURITY AND PRIVACY

Yard protects account access and limits booking information to the people involved in each arrangement.

### 8.1 Authentication and Authorization Mechanisms

The implementation uses:

- Salted scrypt password hashes.
- Opaque session tokens stored as hashes on the server.
- HttpOnly session cookies with SameSite protection and Secure cookies in production.
- Expiring, single-use verification and recovery links.
- Authentication attempt limits by email and action.
- Session revocation after password reset.
- Server-side ownership and participation checks.

Only the receiving business owner may quote or manage its listings. Only the organizer may accept the quote. Request information is restricted to the organizer and the authorized business owner.

### 8.2 Data Protection Strategies

- Validate incoming commands before executing them.
- Check request origins for mutations.
- Use parameterized database queries.
- Recheck permissions and availability on the server.
- Avoid caching private account and request responses.
- Keep secrets in server-side environment variables.
- Exclude password hashes and session tokens from client responses.
- Use transactions to prevent conflicting reservation changes.

Production deployment must provide HTTPS, database access controls, backups, and operational monitoring.

### 8.3 User Privacy Considerations

A request shares necessary event and contact details with the selected business.

Public business contacts are chosen separately from private owner-account information. Optional contact fields remain hidden when blank.

Users can remove saved items, manage their requests, sign out, and download account activity. Data-retention periods, deletion procedures, and final launch privacy wording remain decisions for Yard’s operators.

---

# CHAPTER 9
## TEAM ROLES AND CONTRIBUTIONS

This chapter identifies responsibility areas. Actual names and individual contributions must be completed using the team’s records.

### 9.1 List of Team Members and Roles

| Team member | Proposed role | Responsibility |
|---|---|---|
| To be confirmed | Project lead | Scope, priorities, coordination, and acceptance criteria |
| To be confirmed | UI/UX designer | User flows, Figma screens, and design consistency |
| To be confirmed | Frontend developer | Responsive interfaces, forms, and navigation |
| To be confirmed | Backend/database developer | Authentication, APIs, persistence, and reservation rules |
| To be confirmed | QA/documentation lead | Tests, defect tracking, validation evidence, and documentation |

One person may perform multiple roles. Contribution records should identify completed work rather than assume equal participation.

### 9.2 The Collaboration Process

The proposed process is to:

1. Record requirements and unresolved decisions.
2. Review affected Figma screens and user flows.
3. Assign a bounded implementation task.
4. Implement and review the change.
5. Run relevant automated and browser checks.
6. Update documentation when behavior changes.
7. Record completion evidence and remaining limitations.

---

# CHAPTER 10
## PROJECT MANAGEMENT

Project management focuses on delivering the MVP while keeping commercial decisions, implementation limitations, and launch requirements visible.

### 10.1 Task Breakdown and Assignments

| Work package | Main deliverables | Responsible role |
|---|---|---|
| Requirements and scope | Specification, business rules, exclusions | Project lead |
| Interface design | Figma screens, tokens, navigation flows | UI/UX designer |
| Discovery and storefronts | Home, map, listings, business catalog | Frontend developer |
| Accounts and permissions | Sessions, verification, recovery, ownership checks | Backend developer |
| Booking coordination | Requests, quotes, acceptance, changes, cancellation | Frontend and backend developers |
| Business management | Publishing, availability, direct-booking records | Frontend and backend developers |
| Validation | Automated tests, browser scenarios, accessibility checks | QA lead |
| Launch preparation | Email configuration, build resolution, deployment and content review | Project lead and developers |

Names, deadlines, and effort estimates are **to be confirmed**.

### 10.2 Tools Used for Collaboration

| Tool | Use |
|---|---|
| Figma | Interface design and user-flow review |
| Git | Source control and change history |
| Project repository documentation | Requirements, architecture, design rules, and implementation notes |
| PostgreSQL and Docker Compose | Local persistence and database environment |
| Playwright | Browser-based interaction and layout verification |
| TypeScript and Oxlint | Type checking and static validation |
| Automated workflow tests | Reservation, authorization, revision, and recovery checks |

### 10.3 Risk Assessment and Mitigation Strategies

| Risk | Mitigation or current treatment |
|---|---|
| Concurrent acceptance oversubscribes stock | Transactional availability recheck and serialized reservation updates |
| Users misunderstand confirmation as payment | Explicit direct-payment wording and no automatic paid status |
| Unauthorized access to requests | Server-side participant and business ownership checks |
| Business availability becomes outdated | Availability controls, manual blocks, and direct-booking records |
| Email delivery fails | Persistent email jobs, retries, and a configurable retry worker |
| Map services become unavailable | Listing results remain available for browsing |
| Commercial fees are disputed | Leave commission unconfigured until the commercial policy is agreed |
| External bookings go unreported | Treat direct-booking records as self-reported; do not claim automatic detection |
| Shared workspace locking limits throughput | Measure production load and separate storage/locking concerns as demand grows |
| Build tooling prevents release | Resolve the production build before deployment; do not treat development success as release approval |

Current verification includes passing workflow tests and browser checks for equipment booking, venue booking, cancellation, and the Plan both handoff. The production build remains a release blocker in the current managed environment.

### 10.4 Team Communication Plan and Meeting Schedules

The following is a **proposed schedule**, subject to team confirmation:

| Activity | Frequency | Purpose |
|---|---|---|
| Planning meeting | Weekly | Select priorities, assign tasks, and review blockers |
| Progress update | Each working day | Report completed work, next tasks, and dependencies |
| Design review | Before major UI changes | Confirm navigation and screen behavior |
| Integration review | At milestone completion | Review connected features and test results |
| Release-readiness review | Before deployment | Confirm configuration, content, tests, and unresolved risks |

Decisions should be recorded in the repository or project tracker so the team can trace why requirements changed.

---

# APPENDICES

### Appendix A — Request Statuses

| Status | Meaning |
|---|---|
| Pending | Waiting for the business’s reply; no reservation exists |
| Quoted | A quote is available for review; no reservation exists |
| Confirmed | The quote was accepted and availability reserved |
| Withdrawn | The organizer withdrew an unconfirmed request |
| Declined | The request or quotation was declined |
| Cancelled | A confirmed reservation was cancelled and released |
| Expired | An unaccepted quote passed its expiry |
| Completed | The business recorded fulfilment |

A proposed revision is tracked alongside the existing request. It does not automatically cancel or replace the original booking.

### Appendix B — Minimum Acceptance Criteria

- Search preserves selected event criteria.
- Authentication returns users to the intended action.
- Pending requests and quotes do not reserve stock.
- Only authorized parties can access or change a request.
- Acceptance validates the current quote version and available stock.
- Competing acceptances cannot exceed availability.
- Revisions preserve the original booking until replacement succeeds.
- Cancellation releases stock.
- Plan both carries the confirmed venue’s date and city into equipment search.
- Optional business information stays hidden when blank.
- Initial placeholder photographs have recorded real-photo sources.

### Appendix C — Decisions Remaining Before Launch

- Commission rate, basis, collection method, and cancellation adjustments.
- Production email credentials, sender identity, and retry schedule.
- Production build and deployment verification.
- Replacement or confirmation of sample business content.
- Final operating policies, retention procedures, and launch legal review.
- Team assignments, delivery dates, and support responsibilities.

# REFERENCES

1. [Yard approved blue designs](https://www.figma.com/design/LdGRnkbp9j46JQiJWro2uK/yard?node-id=102-732).
2. [Yard complete user flows](https://www.figma.com/design/LdGRnkbp9j46JQiJWro2uK/yard?node-id=131-837).
3. [Current implementation notes](./yard-implementation.md).
4. [Yard design system](../DESIGN.md).
5. [Data models and validation schemas](../src/lib/yard-model.ts).
6. [Database schema](../db/schema.sql).
