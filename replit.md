# BSH Travel Expense Manager

A full-stack corporate travel expense management system for BSH Infraconsult. Employees capture receipts, create expense reports, request travel pre-approvals, calculate per diem/mileage allowances, and track reimbursements — with multi-role approval workflows and a full audit trail.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/expense-tracker run dev` — run the frontend (port assigned by workflow)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed` — seed DB with cost centers, projects, vendors
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite + Tailwind CSS v4 + shadcn/ui
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- Auth: Clerk (Replit-managed), email restricted to @bsh-infraconsult.com
- API codegen: Orval (from OpenAPI spec → React Query hooks)
- Charts: Recharts
- Build: esbuild (CJS bundle for API server)

## Where things live

- `lib/api-spec/openapi.yaml` — source-of-truth API contract (~50 endpoints)
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas
- `lib/db/src/schema/` — Drizzle ORM table definitions (users, costCenters, projects, vendors, receipts, expenseReports, travelRequests, auditLog)
- `artifacts/api-server/src/routes/` — all Express route handlers
- `artifacts/api-server/src/middlewares/auth.ts` — requireAuth, requireRole, logAudit
- `artifacts/expense-tracker/src/pages/` — all frontend pages
- `artifacts/expense-tracker/src/components/layout.tsx` — sidebar nav with role-based filtering

## Architecture decisions

- **Contract-first API**: OpenAPI spec defines all endpoints; Orval generates typed hooks and schemas. Never hand-write API calls on the frontend.
- **Role stored in DB, not Clerk**: User roles (traveler, approver, accounting, administrator, management, auditor) live in the `users` table, not Clerk publicMetadata. Use `useGetMe()` hook or `useCurrentUser()` to get the role. The layout uses this for nav filtering.
- **Cookie-based auth**: Clerk session cookies are forwarded automatically. Never add Bearer tokens to API calls.
- **JIT user provisioning**: On first `/api/auth/me` call, the middleware creates a DB user record from the Clerk session.
- **Audit logging**: `logAudit()` middleware utility writes every create/update/delete/approve/reject to the `audit_log` table.

## Product

- **Receipts**: Upload with image capture, OCR fields (vendor, date, amount, VAT), category assignment, duplicate detection, policy violation flags
- **Expense Reports**: Group receipts → submit → approval workflow → reimbursement tracking; category breakdown chart
- **Travel Requests**: Pre-approval workflow for upcoming trips with cost estimates; approver can approve/reject with comments
- **Allowances**: Per diem calculator (Germany 2024 rates, meal deductions) and mileage reimbursement calculator
- **Reports & Analytics**: Monthly trend, spend by category (pie), spend by cost center (bar)
- **Approvals Queue**: Unified queue for approvers to action both expense reports and travel requests
- **Audit Trail**: Complete log of all system changes, filterable by entity type
- **Admin Panel**: User management (roles, status), cost center, project, and vendor management

## User preferences

- Email domain restriction: @bsh-infraconsult.com only (enforced by Clerk allowlist)
- Primary color: deep blue-slate (`hsl(222 47% 25%)`)
- Currency: EUR default, supports USD/GBP/CHF

## Gotchas

- **Tailwind v4 + Clerk**: `@layer theme, base, clerk, components, utilities` MUST come BEFORE `@import "tailwindcss"` in index.css. Also need `tailwindcss({ optimize: false })` in vite.config.ts.
- **zodResolver with zod/v4**: Use `zodResolver(schema as any)` — the resolver expects v3 types but we use `zod/v4`.
- **Proxy routing**: All API calls go through `localhost:80/api` (reverse proxy). Never call port 8080 directly.
- **Running dev servers**: Use `restart_workflow` not shell `pnpm dev` — workflows inject PORT and BASE_PATH env vars.
- **Codegen**: After any OpenAPI spec change, run `pnpm --filter @workspace/api-spec run codegen` before touching frontend code.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `.local/skills/clerk-auth/references/setup-and-customization.md` for Clerk integration reference
