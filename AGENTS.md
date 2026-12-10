<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Design system
- Follow DESIGN.md at the repository root for UI color, type, spacing and components.
- Use the exported CSS variables in src/app/design-tokens.css.
- The approved Yard blue draft is Figma section 102:732; complete flows are in 131:837. Preserve the original homepage search pill and use the square border-only availability calendar.

## Image sourcing
- Never generate or use AI-generated images.
- For placeholder or filler imagery, search the web for real photographs or stock photos instead.
- Keep source links for selected photos and identify filler photos as placeholders in design reviews.
