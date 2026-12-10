# Issue 104 — Login crash (React #310) on client navigation to /auth/continue

Issue: https://github.com/Lance-Dsilva/Bidbundle/issues/104

## Root cause

`/auth/continue` was an async server component that rendered nothing and only
called `redirect()`, with a `loading.tsx` Suspense shell in front of it. On a
client-side (soft) navigation — Clerk's `forceRedirectUrl`/`fallbackRedirectUrl`
after sign-in, the server `redirect("/auth/continue")` in `/hoa/sign-in` and
`/admin/sign-in`, and the prefetching Navbar `<Link>` — the App Router committed
the loading shell, then received `NEXT_REDIRECT` in the RSC stream and started a
second navigation mid-transition. React threw #310 inside Next's AppRouter. A
hard load worked because the redirect resolved on the server before any client
router state existed.

## Fix

- `src/lib/server/auth-continue.ts`: `resolveContinueDestination()` holds the
  previous page logic unchanged, returning a path instead of calling `redirect()`.
- `src/app/auth/continue/route.ts`: a `GET` route handler returning a plain HTTP
  307 (`dynamic = "force-dynamic"`, `Cache-Control: private, no-store`). The RSC
  router follows the 307 to the dashboard's flight response; if the final
  response is not a flight response it falls back to a hard navigation, which
  still lands correctly.
- `page.tsx` and `loading.tsx` removed (a page and a route handler cannot share a
  segment). `/auth/continue` no longer shows the branded loader; the sign-in
  pages keep theirs.
- Navbar "Dashboard" is a plain `<a>` so nothing prefetches or soft-navigates
  into a GET that can write.

Destinations are unchanged: no session → `/sign-in`; no profile or invalid role
→ `/get-started/profile`; legacy homeowner who manages an HOA →
`/app/hoa/dashboard`; otherwise `DASHBOARD_BY_ROLE[role]`. Middleware still
protects `/auth/continue(.*)`.

The GET still activates an approved admin grant on first sign-in (pre-existing).
It uses only the session's own Clerk identity, requires a verified primary email
and is idempotent.

No schema change, no migration.

## Verification

- `tests/auth-continue-route.test.ts` (new) covers every destination, the admin
  activation inputs, the name fallback and the cache headers. It fails on the
  parent commit (route missing).
- `tests/auth-loader-route-coverage.test.ts` guards that `page.tsx`/`loading.tsx`
  stay absent and the Navbar does not link to `/auth/continue` with `next/link`.
- Unit tests cannot reproduce the client-router race. Manual verification on a
  local `npx next build && npx next start` with a disposable database is a
  release gate: sign in via `/sign-in`, `/hoa/sign-in`, `/admin/sign-in` and
  `/admin/join/...`; visit `/hoa/sign-in` and `/admin/sign-in` while signed in;
  click Navbar → Dashboard. Each must land on the correct dashboard with no
  client exception.
