# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Next.js App Router starter: Feature-first Layered Architecture, Drizzle + MySQL, cookie session auth. `features/items` is the reference feature; copy its shape for new features.

## Commands

```bash
pnpm dev                 # next dev; PORT comes from .env via scripts/next.mjs (Next cannot read PORT from .env itself)
pnpm build
pnpm lint
pnpm typecheck
pnpm exec next typegen   # regenerate route types (PageProps/LayoutProps) after adding or moving routes

pnpm db:generate --name <change>   # diff db/schema → new SQL in db/migrations (no DB connection needed)
pnpm db:migrate                    # apply migrations (needs DB_* env)
pnpm db:seed                       # sample data; test login: admin / Admin@1234
pnpm db:studio
pnpm build:ops                     # bundle scripts/ops/*.ts → dist/ops/*.cjs (migrate, create-user) for the Docker image

docker compose up -d mysql                 # MySQL only, for pnpm dev
docker compose --profile app up --build    # MySQL → migrate → app
```

No test runner is set up. For quick checks of pure functions (`domain.ts`), run them with `pnpm exec tsx`.

## Architecture

- **The rules live in `docs/architecture-rules.md`** (layers, dependency table, transactions, schema contracts). Follow the `nextjs-structure` skill when it is installed; the rules file wins where they differ.
- `app/` holds routes only. `page.tsx` composes: a sync shell plus async children inside `<Suspense>`. No `_components` (ESLint blocks it, and imports from `@/app/*`).
- One side, so there is no `features/<side>/` level:
  - `features/<feature>/{action.ts, repository.ts, domain.ts, schema.ts, components/}` (`service.ts` only for multi-step workflows).
  - `features/items/service.ts` (CSV import) is the service reference: `readImportFile` parses outside the transaction, `analyzeImport(tx, rows, { lock })` is shared by `previewImport` (no lock) and `commitImport` (FOR UPDATE, then `applyImport` only if no row has an error). Nothing is stored between the two steps; the client sends the file again.
  - `features/auth/` holds `session.ts` (`verifySession()`), the login/logout actions and the login form.
  - `features/shared/action-runner.ts` holds `runAction(fn)`: checks the session, runs `fn({ tx, userId })` in one transaction, and turns `ActionError` / `ER_DUP_ENTRY` into `{ ok: false, error }`.
- `components/ui/` holds primitives with no domain knowledge: `Button`/`ButtonLink`, `@/components/ui/form` (`Field`, `Input`, `Select`, `Textarea`) and `useToastHost()` (`ToastProvider` is in the root layout).
- `lib/` holds domain-free code: `auth/` (HMAC-signed cookie token, scrypt passwords, session cookie), `action-result.ts`, `csv.ts`, `format.ts`, `cn.ts`.

### Docker

- `Dockerfile`: deps → build (`pnpm build` + `pnpm build:ops`) → runtime (`node:24-alpine`, user `node`). The runtime has `server.js`, `ops/migrate.cjs`, `ops/create-user.cjs` and `db/migrations`.
- Ops scripts run outside Next: they load `.env` themselves and build their own connection from `db/config.ts`. Use the drizzle-orm migrator there, not drizzle-kit (not in the image, and it can fail silently).
- `compose.yaml`: `mysql` always; `migrate` and `app` under the `app` profile, sharing the image `nextjs-starter:local`. Containers get env from `environment:` (`.env` is in `.dockerignore`).

### Auth

- `proxy.ts` only does an optimistic cookie check and redirects to `/login`.
- The real check is `verifySession()` (cookie + user still in DB, wrapped in React `cache`). Call it from every page, server component and action that touches data. Do not call it from layouts: they do not re-render on navigation.
- Every `"use server"` export is a public endpoint: check the session and validate input with zod inside it, even when the argument is typed.

### Next 16 specifics

- `cacheComponents: true`. Anything that reads `cookies()`/`headers()`/`searchParams`/`params` must render inside `<Suspense>` (otherwise it is a build error).
- `Date.now()` after awaiting `cookies()` is still flagged as prerender time; call `await connection()` first (`readSessionCookie()` does this).
- After a mutation, actions call `refresh()` from `next/cache`.

### Database

- Schema in `db/schema/*.ts` (camelCase); `casing: "snake_case"` in both `drizzle.config.ts` and `db/index.ts`. Raw `sql` fragments use snake_case names.
- Enum lists live in `db/enums.ts` (no drizzle import) so client components can use them without pulling table definitions into the browser.
- **Times are stored in UTC.** Drizzle always reads and writes DATETIME as UTC, so every connection sets the session `time_zone` to UTC (`db/config.ts`). Display in local time with `lib/format.ts`.
- `updated_at` is set by `$onUpdate` in Drizzle; raw SQL updates must set it themselves.
- Invariants belong in MySQL where possible (UNIQUE, generated columns, FKs, CHECK). Example: `item.name_key` is a STORED generated column with UNIQUE, so "Item 1" and "item1" collide.
- `db` is a lazy proxy: nothing connects at import time, so `next build` works without DB env.
- Scripts outside Next (seed) cannot import `db/index.ts` (`server-only`); they create their own connection from `db/config.ts`, as `db/seed.ts` does.
- `drizzle-kit migrate` can exit 1 without printing the SQL error, and MySQL DDL is not transactional. Run the statements of the failing file one by one to find the cause.

## Tailwind v4

- Colors come from `@theme` in `app/globals.css`; use token classes (`bg-primary`, `text-ink-2`), not `bg-[#…]`.
- Spacing uses the bare scale number (`max-w-107.5`, not `max-w-[430px]`); brackets only for values with no scale or token.
