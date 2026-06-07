---
name: BSH Expense App Setup
description: Critical quirks for the BSH Travel Expense Manager stack (Tailwind v4, Clerk, zod/v4, React Query).
---

## Tailwind v4 + Clerk

`@layer theme, base, clerk, components, utilities` MUST appear BEFORE `@import "tailwindcss"` in `index.css`.
Also requires `tailwindcss({ optimize: false })` in `vite.config.ts` — otherwise Clerk component styles break.

**Why:** Tailwind v4 processes `@layer` declarations differently; without the explicit layer order, Clerk's `clerk` CSS layer gets hoisted and overrides app styles.

**How to apply:** Any time Tailwind v4 + Clerk are used together, check both `index.css` and `vite.config.ts`.

## zodResolver with zod/v4

Use `zodResolver(schema as any)` — `@hookform/resolvers/zod` expects Zod v3's internal types (`_type`, `_parse`, etc.) but `zod/v4` removes them.

**Why:** The resolver package pins to `zod ^3.x`; until a v4-aware resolver ships, the cast is the safe workaround.

## Role in DB, not Clerk

User roles live in the DB `users.role` column, not Clerk `publicMetadata`. Use `useGetMe()` or the `useCurrentUser()` hook at `src/hooks/useCurrentUser.ts` for the role in all frontend components.

**Why:** Avoids syncing state between Clerk and the DB; the DB is the single source of truth.

## Seed data

Run `pnpm --filter @workspace/scripts run seed` to populate cost centers, projects, and preset vendors. The seed is idempotent (checks for existing rows before inserting).
