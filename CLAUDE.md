# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Next.js App Router starter, branch `api-tanstack` (branch `api` plus a browser path with TanStack Query; `api` is the lean server-only version): Next is the frontend of a separate backend API (no database here). Feature-first Layered Architecture, TanStack Query, tokens in httpOnly cookies with automatic refresh. `features/items` is the reference feature; copy its shape for new features. Branch `main` is the Drizzle + MySQL variant.

## Commands

```bash
pnpm mock-api            # mock backend on http://127.0.0.1:4000 (scripts/mock-api.mjs, node:http, in-memory); login admin / Admin@1234
pnpm dev                 # next dev; PORT comes from .env via scripts/next.mjs (Next cannot read PORT from .env itself)
pnpm build
pnpm lint
pnpm typecheck
pnpm exec next typegen   # regenerate route types (PageProps/LayoutProps/RouteContext) after adding or moving routes

docker compose up -d mock-api               # mock API only, for pnpm dev
docker compose --profile app up --build     # mock API + app
```

`MOCK_ACCESS_TTL` (seconds) sets the access token lifetime of the mock; keep it short to exercise the refresh path. No test runner is set up.

## Architecture

- **The rules live in `docs/architecture-rules.md`.** Follow the `nextjs-structure` skill (its `references/api.md` covers this setup) when it is installed; the rules file wins where they differ.
- `app/` holds routes only; `page.tsx` composes a sync shell plus async children inside `<Suspense>`. No `_components` (ESLint blocks it, and imports from `@/app/*`).
- One side, so there is no `features/<side>/` level. A feature: `api.ts` (endpoints, written once, take an `ApiClient`, map the raw API shape to UI types), `action.ts` (`"use server"`: zod → `api.ts` → `refresh()`), `hook.ts` (`"use client"`: TanStack + `browserApi`), `domain.ts` (hand-written UI types, query keys, labels, UI rules), `schema.ts`, `components/`.
- `lib/action-runner.ts`: `runAction`, `ActionResult`, `ActionError`. `runAction` turns `ActionError` and `ApiError` 4xx into `{ ok: false, error, fieldErrors }`, redirects to `/login` on 401, turns unknown errors into a generic message (logged on the server), and runs `fn` inside the action scope (`lib/api/action-scope.ts`, AsyncLocalStorage).
- The backend owns business rules and returns errors as `{ code, message, fields? }`. `domain.ts` rules (`nextStatuses`, `canDelete`) only decide which buttons to show and must mirror the backend.

### Auth and tokens

- Login action calls `POST /auth/login` and stores `access_token` and `refresh_token` as httpOnly cookies (`tokenCookies()` in `lib/api/config.ts`). The access cookie expires 30 s before the backend token.
- `proxy.ts` runs on every page and on `/api/backend/*`: when the access cookie is gone but a refresh cookie exists, it calls `POST /auth/refresh`, puts the new tokens on the current request (so the render sees them) and sets them on the response. Refreshing happens here because Server Components cannot set cookies. `lib/api/refresh.ts` dedupes concurrent refreshes per process; it must stay importable from the proxy (no `server-only`).
- `verifySession()` (`features/auth/session.ts`) asks the backend (`GET /auth/me`, includes `permissions`), wrapped in React `cache`. `requirePermission(PERMISSIONS.x)` wraps it and redirects to `/forbidden`.
- Page rules (API mode: the backend checks token and permission on every call):
  - page that only reads backend data → nothing to add (`serverApi`: 401 → `/login`, 403 during render → `/forbidden`)
  - page that needs a specific permission → `await requirePermission(PERMISSIONS.items.view)` (returns the session for `can()` checks)
  - page that needs user data, or shows login-only content without calling the backend → `await verifySession()`
  - never from layouts (they do not re-render on navigation)
- Permission codes live in `features/auth/domain.ts` (`PERMISSIONS`, `can`); always use the constants. Hiding buttons with `can()` is UX only; the mock enforces with 403 (`ROLE_PERMISSIONS` in `scripts/mock-api.mjs`).
- 401/403 handling is central: `serverApi` (403 inside `runAction` — known through the AsyncLocalStorage action scope — is thrown so the action shows a message instead of redirecting), `runAction`, `prefetch()` in `lib/query.ts` (`queryClient.query` + `unstable_rethrow`, so redirects are not swallowed), and `QueryCache`/`MutationCache` `onError` in `components/providers.tsx` (401 → `/login`). Never `.catch(() => {})` around `serverApi`.
- The mock's access token is a JWT (HS256, `MOCK_JWT_SECRET`) with `perms`. To skip `/auth/me`, decode it inside `verifySession()` but verify the signature: users can edit their own cookies.
- Browser calls go through `app/api/backend/[...path]/route.ts`, which attaches the Bearer token; the browser never sees a token. `NEXT_PUBLIC_API_MODE=direct` skips the proxy (needs `NEXT_PUBLIC_API_URL`, `COOKIE_DOMAIN`, backend reading the cookie and CORS with credentials; `next.config.ts` adds the origin to CSP `connect-src`).
- Every `"use server"` export is a public endpoint: validate input with zod inside it. The backend checks the token on every call.

### Status pages

- 403 → `app/(app)/forbidden/page.tsx`; `notFound()` in the app → `app/(app)/not-found.tsx`; unknown URL → `app/not-found.tsx`; render errors (backend 5xx, network) → `app/(app)/error.tsx`; errors from the `(app)` layout → `app/error.tsx`; root layout → `app/global-error.tsx`. All use `components/ui/status-page.tsx`.
- Next 16 error boundaries receive `{ error: unknown, retry }`; in production only `error.digest` reaches the browser (matches the server log).
- `error.tsx` does not wrap the layout of its own segment, so layout components that call the backend (`UserMenu`) catch their own errors (with `unstable_rethrow`).
- `runAction` turns unknown errors into a generic message (logged on the server) instead of crashing the page.
- `refreshTokens()` returns null only when the backend rejects the refresh token (4xx); on 5xx/network it throws and `proxy.ts` lets the request through without clearing cookies.

### Data flow

- Page data: Server Component calls `api.ts` with `serverApi` (no `repository.ts`: a wrapper that only passes `serverApi` would be a pass-through; add one only for real server-side logic such as combining endpoints or caching). Client-driven data (search-as-you-type): `hook.ts`. Server first, client after: `prefetch(queryClient, …)` from `lib/query.ts` (prefetchQuery is deprecated since TanStack 5.108) + `HydrationBoundary` with the same `itemKeys` key (`app/(app)/items/page.tsx`).
- After a write, refresh both: `refresh()` (action) or `router.refresh()` (client) for server-rendered parts, and `invalidateQueries({ queryKey: itemKeys.all })` for the TanStack cache.
- `serverApi` is created on first use, so `next build` works without `API_URL`.

### Next 16 specifics

- `cacheComponents: true`. Anything that reads `cookies()`/`headers()`/`searchParams`/`params` must render inside `<Suspense>` (otherwise it is a build error).
- Proxy (`proxy.ts`, formerly middleware) runs on the Node.js runtime.

## Tailwind v4

- Colors come from `@theme` in `app/globals.css`; use token classes (`bg-primary`, `text-ink-2`), not `bg-[#…]`.
- Spacing uses the bare scale number (`max-w-107.5`, not `max-w-[430px]`); brackets only for values with no scale or token.
