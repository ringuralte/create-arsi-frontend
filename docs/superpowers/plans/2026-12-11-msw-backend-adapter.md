# RIN-455 MSW Test Harness and Backend Adapter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generated apps fake the network with typed MSW handlers instead of `stubFetch`, and all
Laravel-specific knowledge (Sanctum CSRF, the 419 retry, Lighthouse's error shapes) lives in one
backend adapter. Only the adapter's own tests name Laravel concepts.

**Why (user, 2026-12-11):** real apps are bigger than the starter. A screen sends many requests, so
tests need shared default answers and typed fake responses. Four apps already use MSW
(cms-vanglaini-v3, website-triket, web-chico, web-cog); only atc uses `stubFetch` (17 files, moves
in its own alignment issue). Tests should not depend on the backend framework where they don't
have to, so a project with another backend swaps one adapter, not every test.

**Architecture:**

- `app/lib/backend/laravel.ts`: the adapter. It holds the CSRF cookie URL, reading `XSRF-TOKEN`,
  the "refresh after 419" rule, `isAuthenticationError` and validation-message parsing. The
  transport (`graphql-client.ts`) imports these instead of holding them. `auth-error.ts` and
  `parse-graphql-errors.ts` stay as one-line re-exports, so existing imports keep working.
- `app/test/responses.ts`: neutral response builders: `data(value)`, `sessionExpired()`,
  `validationError(fields)`, `forbidden()`, `serverError()`. Each returns what the adapter's backend
  sends (for Laravel, for example, `sessionExpired()` is Lighthouse's `Unauthenticated.` with HTTP
  200). It has no MSW or Playwright imports, so Vitest and the e2e fake API both use it.
- `app/test/server.ts`: `server` (`setupServer` from `msw/node`), `api` (`graphql.link` on the test
  GraphQL URL) and `handlers.ts` with the happy-path defaults. One setup file starts it for both
  Vitest projects (`unit` and `dom`).
- `app/test/fetch.ts` (`stubFetch`, `isOperation`, `graphqlData`, `graphqlError`) is deleted.
- `e2e/fake-api.ts` keeps `page.route`, but builds its answers with `app/test/responses.ts`, and its
  Sanctum/CSRF simulation moves into one marked block.

**Tech Stack:** MSW 3.0.10 (`msw/node`, `msw/http`, `msw/graphql`), Vitest 5.1, Playwright 1.65.

**Spec:** Linear RIN-455. Branches from `feat/test-retrofit` (RIN-411), because both change
`vitest.config.ts` and the base `AGENTS.md`; RIN-411's guide section waits for this.

## Global Constraints

- `msw` `^3.0.10` (published 2026-12-08, outside pnpm's one-day delay). Peers: `vite >=6`,
  `graphql >=16`, `typescript >=5.9` (TS 7.0.2 satisfies it).
- MSW 3 API (checked against its 2.x→3.x migration guide): import `http`/`HttpResponse` from
  `msw/http` and `graphql` from `msw/graphql`. GraphQL handlers hang off `graphql.link(url)`.
  `onUnhandledRequest` is now `onUnhandledFrame({ frame, defaults })`. Calling `listen()` twice throws.
- An unanswered request still fails the test, even if the component swallows the error:
  `onUnhandledFrame` records it, and `afterEach` throws (same message style as today).
- Public names apps already import keep working: `isAuthenticationError` from `~/lib/auth-error`,
  `parseGraphqlErrors` from `~/lib/parse-graphql-errors`, `graphqlRequest`/`createGraphqlClient`.
- Transport behavior doesn't change: same headers, one CSRF retry, same `ClientError` shapes. The
  existing transport suite must pass unchanged apart from imports.
- No release; ships with the next patch release, with RIN-409/410/411.

## Review Focus (decisions for the user)

1. **The transport tests keep their injected `fetch`.** `graphql-client.test.ts` doesn't use
   `stubFetch`; it passes a fake through the client's `fetch` option, which is part of the
   transport's API (SSR injects its own). Those tests check raw details (multipart order, retry
   count, header per request) and are the adapter's own Laravel tests. Plan: keep them as they are.
   Alternative: rewrite them on MSW too (about 300 lines, no behavior gain).
2. **How far the adapter goes.** The plan moves Laravel _rules_ into one file the transport
   imports. It does not make the transport take a pluggable adapter object; another backend would
   edit `laravel.ts` (or copy it as `other.ts` and change one import). A pluggable interface can
   come when a second backend actually exists.
3. **`extract-xsrf-from-cookie.ts`** is unused in the templates and duplicates the transport's own
   `XSRF-TOKEN` reader. Plan: delete it (the adapter keeps one reader). Apps that still import it
   keep their own copy.
4. **The viewer test's `AbortSignal` assertion** checks that the query's signal reaches `fetch`.
   With MSW every request has a signal, so the check means nothing there. The transport suite
   already covers abort and cancel. Plan: drop that one assertion.
5. **e2e stays on `page.route`.** `@msw/playwright` could share handlers with Vitest later. Not
   now: the fake API's session and CSRF state already work and are tested.

---

### Task 0: Branch

- [x] **Step 1:** `git switch -c feat/msw-harness feat/test-retrofit`. `git status` is clean.

### Task 1: The Laravel adapter

**Files:**

- Create: `templates/base/app/lib/backend/laravel.ts`
- Create: `templates/base/app/lib/backend/laravel.test.ts` (moved from `auth-error.test.ts`, plus
  `validationMessages` cases moved from any existing coverage)
- Modify: `templates/base/app/lib/graphql-client.ts` (import `csrfCookieUrl`, `readXsrfToken`,
  `XSRF_HEADER`, `shouldRefreshCsrf` from the adapter)
- Modify: `templates/base/app/lib/auth-error.ts`, `parse-graphql-errors.ts` (re-export)
- Delete: `templates/base/app/lib/auth-error.test.ts`, `templates/base/app/lib/extract-xsrf-from-cookie.ts`

- [x] **Step 1:** Move `auth-error.test.ts` to `backend/laravel.test.ts`, importing from
      `./laravel`. Add tests for `readXsrfToken` (decodes, tolerates bad encoding, missing cookie)
      and `validationMessages` (Lighthouse `extensions.validation`). Run: FAIL (module missing).
- [x] **Step 2:** Write `laravel.ts` with those functions plus `csrfCookieUrl(baseUrl)`,
      `XSRF_HEADER = 'X-XSRF-TOKEN'` and `shouldRefreshCsrf(error)` (a `ClientError` with status 419).
      Point the transport, `auth-error.ts` and `parse-graphql-errors.ts` at it.
- [x] **Step 3:** `pnpm test` (root runs the shipped transport suite) passes unchanged: 122/122.
      Root shim `tests/laravel-adapter.test.ts` runs the adapter suite, like `tests/graphql-client.test.ts`.
- [x] **Step 4: Commit** `refactor(template): keep Laravel rules in one backend adapter (RIN-455)`.

### Task 2: MSW harness and neutral responses

**Files:**

- Create: `templates/base/app/test/responses.ts`, `server.ts`, `handlers.ts`, `msw-setup.ts`
- Modify: `templates/base/app/test/setup.ts`, `index.ts`; `templates/base/vitest.config.ts`
  (`msw-setup.ts` in both projects' `setupFiles`; drop `unstubGlobals` if nothing else needs it)
- Modify: `templates/base/package.json` (`msw`)
- Modify: `templates/base/app/lib/viewer-queries.test.tsx`
- Delete: `templates/base/app/test/fetch.ts`
- Modify: `tests/scaffold.test.js` (`app/test` contains `server.ts`, `responses.ts`, not `fetch.ts`;
  `msw` is a dev dependency)

- [x] **Step 1:** Rewrite `viewer-queries.test.tsx` against the new API, as the failing test:

  ```tsx
  it('shows the signed-in user', async () => {
    renderWithProviders(<Viewer />) // the default handler answers Viewer
    expect(await screen.findByText('Signed in as Alex Morgan')).toBeInTheDocument()
  })

  it('asks to sign in when the session has expired', async () => {
    server.use(api.query(ViewerDocument, () => sessionExpired()))
    renderWithProviders(<Viewer />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Please sign in.')
  })

  it('shows a permission error without asking to sign in again', async () => {
    server.use(api.query(ViewerDocument, () => forbidden()))
    renderWithProviders(<Viewer />)
    expect(await screen.findByRole('alert')).not.toHaveTextContent('Please sign in.')
  })
  ```

  Add one test that an unanswered operation fails: a component sends a query with no handler,
  and `assertNoUnhandledRequests()` throws with its name. Run: FAIL (modules missing).

- [x] **Step 2:** Write `responses.ts` (each builder returns a `Response`), `handlers.ts`
      (`api.query(ViewerDocument, ...)` default), `server.ts` and `msw-setup.ts`: `listen` with
      `onUnhandledFrame` recording `METHOD url (operation)`, `resetHandlers` and the unhandled check
      in `afterEach`, `close` in `afterAll`. Export `server`, `api` and the builders from `~/test`.
      Delete `fetch.ts`; move `assertNoUnhandledRequests` into `msw-setup.ts`.
- [x] **Step 3:** `pnpm test` passes. Generate one app (tanstack-router + mantine), run its `pnpm test`
      and `pnpm typecheck`: the typed handler rejects a wrong response shape (try it once, revert).
- [x] **Step 4: Commit** `feat(template): fake the network with typed MSW handlers (RIN-455)`.

Notes (2026-12-11): the unanswered-request check uses a last-in-line `http.all('*')` handler rather
than `onUnhandledFrame`, because it can read the body for the operation name and needs no
`msw/experimental` import; `onUnhandledFrame: 'error'` stays as a backstop. `server.ts` holds the
list, so the check can be imported without re-running the setup file. Proven in a generated
tanstack-router + mantine app: 90 tests pass; a handler returning `fullName` instead of `name` fails
`typecheck` (TS2353); a test that swallows an unanswered request's error still fails with
`No MSW handler answered these requests: POST http://api.test/graphql (UpdateProfile)`.

### Task 3: Neutral e2e fake API

**Files:**

- Modify: `templates/base/e2e/fake-api.ts` (answers from `~/test/responses`, Laravel CSRF block marked)
- Modify: `templates/base/e2e/fake-api.spec.ts` (test names say "session expired", "CSRF check";
  the file's header says it's the adapter's fake)

- [x] **Step 1:** Replace the local `unauthenticated` object with `sessionExpired()`'s body. Keep
      `signIn()`, `expireSession()`, `handle()`. Group the `/sanctum/csrf-cookie` route and the 419
      check under one `// Laravel (Sanctum) behavior` block.
- [x] **Step 2:** `pnpm test:e2e` in the generated app from Task 2: 4/4 pass.
- [x] **Step 3: Commit** `refactor(template): build e2e fake responses from the shared builders (RIN-455)`.

Notes (2026-12-11): the CSRF test in `fake-api.spec.ts` stays Laravel-specific by nature (it tests
the fake's Sanctum rule) and is marked as such. The first two `test:e2e` runs in the freshly built
app took about 2.3 minutes, with each test about 1 s; the time was spent after the tests. Four runs
after that (with the shared import and with a local copy) took 3–6 s including the build. Not
reproduced; if it comes back, start with `DEBUG=pw:webserver` and the worker teardown.

### Task 4: Docs

**Files:**

- Modify: `templates/base/AGENTS.md` (Testing: MSW, `server.use`, the builders; Data and errors:
  the adapter is the only place for backend rules)
- Modify: `docs/stack.md` (MSW 3.0.10 row), `docs/upgrade-guide.md` (short "Apps already on MSW 2"
  note: new import paths, `graphql.link`, `onUnhandledFrame`)
- Modify: `docs/upgrade-guide.md` section 1 (transport): "Replace `extract-xsrf-from-cookie` /
  `extract-xsrf-token-from-cookie` and hand-built upload `fetch` calls with the client; if a call
  truly can't use it, import `readXsrfToken` from the adapter." (User, 2026-12-11: about 20 older
  apps use the helper in their own client and in direct uploads, for example website-cyma's tiptap
  upload and web-bumro's customer chat. The 8 apps on the starter client already don't.)

- [x] **Step 1:** Write the changes. `grep -rn "stubFetch\|graphqlData\|isOperation" templates docs`
      prints nothing outside the plan files.
- [x] **Step 2:** `pnpm lint`, `pnpm format:check`, `pnpm test` pass.
- [x] **Step 3: Commit** `docs(template): document the MSW harness and backend adapter (RIN-455)`.

### Task 5: Verify and record

- [x] **Step 1:** `pnpm verify:templates --output ~/.cache/arsi-rin455` (all 18), then
      `pnpm verify:browser ~/.cache/arsi-rin455`.
- [x] **Step 2:** `grep -rlnE "Unauthenticated|sanctum|Sanctum|Lighthouse|419|XSRF" templates` lists
      only `backend/laravel*`, `graphql-client*`, `e2e/fake-api*` and docs.
- [x] **Step 3:** Tick this plan, comment on RIN-455 with results and the next step (RIN-411's
      guide). Commit `docs(plan): record RIN-455 verification`.

Results (2026-12-11): 18/18 pass (`~/.cache/arsi-rin455`). `verify:browser` passes. The Laravel-term
search lists `backend/laravel*`, `graphql-client*`, `e2e/fake-api*`, plus `app/test/responses.ts`
(the builder file, by design) and `query-client.test.ts` (419 is one of seven HTTP statuses in a
generic no-retry check). No screen or component test names a Laravel concept.

Slow e2e runs, not reproduced: the first `verify:browser` after the matrix took about 2.3 minutes
per app (each test about 1 s; the time was outside the tests), as did the first two `test:e2e` runs
in the Task 2 app. Ruled out: a cold Playwright transform cache (4 s), leftover processes (none),
the shared `responses.ts` import (fast with a local copy too), and "first run in a fresh app" (a
fresh app right after its build took 3.8 s). The identical `verify:browser` command then took 22 s
in total, and 8 runs in all were fast. Treated as environmental (machine busy after the matrix). If
it returns, run with `DEBUG='pw:webserver,pw:browser*,pw:test:worker*'` piped through a timestamp
and look for the gap.

