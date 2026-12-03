# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Next.js App Router starter, branch `api`: Next is the frontend of a separate backend API (no database here), server path only (Server Components + server actions). Feature-first Layered Architecture, tokens in httpOnly cookies with automatic refresh, permissions, central 401/403 handling, status pages. `features/items` is the reference feature; copy its shape for new features. Branch `main` is the Drizzle + MySQL variant; branch `api-tanstack` adds a browser path with TanStack Query.

## Commands

```bash
pnpm mock-api            # mock backend on http://127.0.0.1:4000 (scripts/mock-api.mjs, node:http, in-memory)
                         # login admin / Admin@1234 (all rights) · viewer / Viewer@1234 (read only)
pnpm dev                 # next dev; PORT comes from .env via scripts/next.mjs (Next cannot read PORT from .env itself)
pnpm build
pnpm lint
pnpm typecheck
pnpm exec next typegen   # regenerate route types (PageProps/LayoutProps) after adding or moving routes

docker compose up -d mock-api               # mock API only, for pnpm dev
docker compose --profile app up --build     # mock API + app
```

`MOCK_ACCESS_TTL` (seconds) sets the access token lifetime of the mock; keep it short to exercise the refresh path. No test runner is set up.

## Architecture

- **The rules live in `docs/architecture-rules.md`.** Follow the `nextjs-structure` skill (its `references/api.md` covers this setup) when it is installed; the rules file wins where they differ.
- `app/` holds routes only; `page.tsx` composes a sync shell plus async children inside `<Suspense>`. No `_components` (ESLint blocks it, and imports from `@/app/*`).
- One side, so there is no `features/<side>/` level. A feature:
  - `api.ts`: backend endpoints, reads and writes. Each takes an `ApiClient` and maps the raw API shape to UI types. Pages call it with `serverApi`.
  - `action.ts`: `"use server"`, **writes only**, because every export is a public endpoint. Each action validates with zod and calls `api.ts` through `runAction`, then `refresh()`.
  - `domain.ts`: hand-written UI types, labels and UI rules.
  - `schema.ts` (forms only), `components/`.
  - **No `repository.ts`:** a wrapper that only passes `serverApi` is a pass-through.
- `lib/action-runner.ts`: `runAction`, `ActionResult`, `ActionError`. `runAction` turns `ActionError` and `ApiError` 4xx into `{ ok: false, error, fieldErrors }`, redirects to `/login` on 401, and turns unknown errors into a generic message that is logged on the server.
- The backend owns business rules and returns errors as `{ code, message, fields? }`. `domain.ts` rules (`nextStatuses`, `canDelete`) only decide which buttons to show and must mirror the backend.

### Auth, tokens and permissions

- **Login:** the login action calls `POST /auth/login` and stores `access_token` and `refresh_token` as httpOnly cookies (`tokenCookies()` in `lib/api/config.ts`). The access cookie expires 30 s before the backend token.
- **`proxy.ts`** requires a cookie on every page. When the access cookie is gone but a refresh cookie exists, it calls `POST /auth/refresh`, puts the new tokens on the current request and sets them on the response (Server Components cannot set cookies).
  - `refreshTokens()` returns null only when the backend rejects the refresh token (4xx), and that clears the session.
  - On 5xx or network errors it throws and the proxy lets the request through with the cookies kept.
  - Concurrent refreshes are deduped per process.
  - `lib/api/refresh.ts` must stay importable from the proxy (no `server-only`).
- **`serverApi`** (`lib/api/server.ts`):
  - 401 → `/login`.
  - 403 → `/forbidden` while rendering. Inside `runAction`, it throws instead, so the action shows a message. The action scope is an AsyncLocalStorage in `lib/api/action-scope.ts`, which `runAction` sets.
  - `baseUrl` is read at call time, so `next build` works without `API_URL`.
- **Page rules** (the backend checks token and permission on every call):
  - Reads backend data only → nothing to add.
  - Needs a specific permission → `await requirePermission(PERMISSIONS.items.view)`. It returns the session for `can()` checks.
  - Needs user data, or shows login-only content without a backend call → `await verifySession()`. It calls `GET /auth/me`, cached per request.
  - Never from layouts (they do not re-render on navigation).
- **Permission codes** live in `features/auth/domain.ts` (`PERMISSIONS`, `can`); always use the constants. Hiding buttons with `can()` is UX only.
- **The mock** issues HS256 JWTs (`MOCK_JWT_SECRET`) with `perms`, and `ROLE_PERMISSIONS` there answers 403.
  - To skip `/auth/me`, decode the JWT inside `verifySession()`, but verify the signature, because users can edit their own cookies.
- **Never `.catch(() => {})` around `serverApi`:** it swallows `redirect()`/`notFound()`. Catch the specific `ApiError`, or call `unstable_rethrow(err)` first.

### Status pages

- `/forbidden` → `app/(app)/forbidden/page.tsx`.
- `notFound()` in the app → `app/(app)/not-found.tsx`; an unknown URL → `app/not-found.tsx`.
- Render errors → `app/(app)/error.tsx`; errors from the `(app)` layout → `app/error.tsx`; errors from the root layout → `app/global-error.tsx`.
- All of them use `components/ui/status-page.tsx`.
- Next 16 error boundaries receive `{ error: unknown, retry }`. In production only `error.digest` reaches the browser.
- `error.tsx` does not wrap the layout of its own segment, so layout components that call the backend (`UserMenu`) catch their own errors (with `unstable_rethrow`).

### Next 16 specifics

- `cacheComponents: true`. Anything that reads `cookies()`/`headers()`/`searchParams`/`params` must render inside `<Suspense>` (otherwise it is a build error).
- Proxy (`proxy.ts`, formerly middleware) runs on the Node.js runtime.
- A redirect inside a streamed `<Suspense>` boundary arrives as status 200 with a client redirect (meta refresh). This is expected.

## Tailwind v4

- Colors come from `@theme` in `app/globals.css`; use token classes (`bg-primary`, `text-ink-2`), not `bg-[#…]`.
- Spacing uses the bare scale number (`max-w-107.5`, not `max-w-[430px]`); brackets only for values with no scale or token.
