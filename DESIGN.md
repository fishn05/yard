# Yard design system

The approved visual source is the [blue drafting section](https://www.figma.com/design/LdGRnkbp9j46JQiJWro2uK/yard?node-id=102-732), with [complete flows](https://www.figma.com/design/LdGRnkbp9j46JQiJWro2uK/yard?node-id=131-837). This replaces the earlier green / Airbnb palette while retaining the existing homepage search composition.

Use the exported variables in `src/app/design-tokens.css`. Poppins is the shared typeface, with regular, medium and semibold weights. Use a white canvas, restrained borders, real photography and blue for primary actions and selected states.

| Role | Token | Value |
| --- | --- | --- |
| Primary action | `--ds-color-primary` | #2459D3 |
| Active action | `--ds-color-primary-active` | #1C46A8 |
| Selected / information tint | `--ds-color-garden-soft` | #EEF3FF |
| Primary text | `--ds-color-ink` | #131C2E |
| Body text | `--ds-color-body` | #465168 |
| Secondary text | `--ds-color-muted` | #647087 |
| Border | `--ds-color-hairline` | #E2E7EF |
| Soft surface | `--ds-color-surface-soft` | #F7F9FC |
| Canvas | `--ds-color-canvas` | #FFFFFF |

The legacy `garden-soft` token name is retained for compatibility; its role is now the blue selected/information tint.

## Layout and components

- Desktop app frames are 1440px, with a fluid content area and 64px gutters. Reduce gutters and stack columns on smaller screens.
- Headings are 24–28px, semibold; section headings 20–22px; body 14px; metadata 12–13px. Keep readable wrapping rather than fixed frame positioning.
- Primary and secondary buttons are pills, 48px high, with explicit focus, hover and disabled states. Blue is reserved for actions and selected states.
- Cards and photos use 12–16px radii. Inputs use 8px radii and visible borders. Functional panels use the soft surface; explanatory notices use the blue tint.
- Preserve the continuous homepage search pill, its segmented controls and underline mode tabs. As requested, collapse the search into a compact segmented header pill after scrolling past it. The same compact search persists on the map and expands for edits; the URL is the source for applied map search values.
- Map discovery has Venues / Equipment modes. Location, event dates and guests or quantity belong in the header search; keyword search and additional filters sit in a compact row above the results and map. Results scroll separately on the left; the map occupies the right side. Mobile switches between the map and list.
- Availability calendars have seven flush columns, Sunday first, with square cells, no rounded corners and no solid day fills. Dates sit at the top left, status or remaining quantity at the bottom. Selected cells use a blue outline; unavailable cells use dashed borders. Month and year sit on opposite sides of the header.
- Contact details belong on the public business storefront. Structured requests begin from one listing. Optional policy, care, delivery, contact-hour and social sections stay hidden when blank.

## Interaction contract

A pending request and an unaccepted quote reserve nothing. The business sends a quote; the organizer accepts its current version; Yard rechecks and reserves availability in the same transaction. A revision preserves the old reservation until the replacement succeeds. Cancellation releases stock. Payment, delivery, refunds and fulfilment are arranged directly with the business. Do not add a customer service fee or paid badge.

Sign-in preserves the listing, date, guest count or quantity and event city. It returns to review without submitting automatically. One identity can have organizer and owned business workspaces; authorization is enforced on the server.

## Imagery

Never generate or use AI-generated images. The real stock photos below are placeholders for the initial sample catalog, not photographs of the named businesses. Imported Figma assets are stored locally in `public/images/stock`; no temporary Figma URLs ship in the app.

| Local file | Subject | Real photo source |
| --- | --- | --- |
| `beed1.png` | Garden | https://www.pexels.com/photo/9439453/ |
| `efd98.png` | Loft | https://www.pexels.com/photo/4915558/ |
| `350ef.png` | Pavilion | https://www.pexels.com/photo/34808315/ |
| `b385a.png` | Chairs | https://www.pexels.com/photo/6292987/ |
| `d81e3.png` | Tent | https://www.pexels.com/photo/33115768/ |
| `34237.png` | Sound | https://www.pexels.com/photo/5337092/ |
| `68995.png` | Lighting | https://www.pexels.com/photo/5389617/ |
| `3b0b2.png` | Event banner | https://www.pexels.com/photo/8392460/ |

Review the rendered desktop and mobile pages, keyboard focus, calendar geometry and the request/quote/confirmation sequence before handoff.
