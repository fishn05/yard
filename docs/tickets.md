# Implementation tickets

The backlog separates 6 layout tickets, 7 API integration tickets, and 8 backend tickets. Existing issues were revised in place; no issues were deleted in this revision.

Layouts use fixture props and callbacks. Backend work is verified through HTTP and PostgreSQL. Integration can start with contract responses and a component harness; final live verification requires the corresponding UI and API. No formal blocking links were added, and issue numbers are not an implementation order.

The target API and response fields are in [api.md](./api.md); persistence rules are in [database.md](./database.md). PostgreSQL remains the production source of truth.

## Layout

| GitHub issue | Work |
| --- | --- |
| [#20](https://github.com/fishn05/yard/issues/20) | Shared shell, homepages, and How Yard works |
| [#22](https://github.com/fishn05/yard/issues/22) | Venue search and detail layouts |
| [#25](https://github.com/fishn05/yard/issues/25) | Equipment search and detail layouts |
| [#24](https://github.com/fishn05/yard/issues/24) | Venue and equipment booking form layouts |
| [#28](https://github.com/fishn05/yard/issues/28) | Venue and equipment confirmation layouts |
| [#30](https://github.com/fishn05/yard/issues/30) | My bookings and cancellation layouts |

## Integration

| GitHub issue | Work |
| --- | --- |
| [#21](https://github.com/fishn05/yard/issues/21) | Connect homepage discovery and search navigation |
| [#23](https://github.com/fishn05/yard/issues/23) | Connect venue search, details, and availability |
| [#26](https://github.com/fishn05/yard/issues/26) | Connect equipment search, details, and stock |
| [#27](https://github.com/fishn05/yard/issues/27) | Connect venue form submission and confirmation redirect |
| [#29](https://github.com/fishn05/yard/issues/29) | Connect equipment submission and confirmation redirect |
| [#31](https://github.com/fishn05/yard/issues/31) | Connect confirmations and My bookings |
| [#33](https://github.com/fishn05/yard/issues/33) | Connect cancellation and refresh affected views |

## Backend

| GitHub issue | Work |
| --- | --- |
| [#32](https://github.com/fishn05/yard/issues/32) | PostgreSQL schema, seeds, connection, and health |
| [#34](https://github.com/fishn05/yard/issues/34) | Venue catalog, details, and availability API |
| [#35](https://github.com/fishn05/yard/issues/35) | Equipment catalog, details, and stock API |
| [#36](https://github.com/fishn05/yard/issues/36) | Venue booking transaction and validation |
| [#37](https://github.com/fishn05/yard/issues/37) | Equipment booking transaction and validation |
| [#38](https://github.com/fishn05/yard/issues/38) | Booking detail and status-filtered list API |
| [#39](https://github.com/fishn05/yard/issues/39) | Idempotent cancellation and restored availability |
| [#40](https://github.com/fishn05/yard/issues/40) | Demo reset and PostgreSQL data-flow walkthrough |

Use the approved final Figma page, DESIGN.md, and exported tokens for layouts. Keep venue/equipment reservations independent. No accounts, payments, reviews, messaging, supplier dashboards, or automatic bundles are included.

Full definitions and publication records: [issue-replacement.json](./planning/issue-replacement.json), [published-issues.json](./planning/published-issues.json). The previous full-stack issue bodies are preserved in [full-stack-live-issues-backup.json](./planning/full-stack-live-issues-backup.json).
