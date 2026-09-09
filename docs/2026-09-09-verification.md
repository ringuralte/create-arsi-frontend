# Reference stack verification — 2026-09-09

The complete generated-app matrix passed: **18 of 18 combinations**.

| Router                              | Mantine | shadcn / Base UI | Plain Tailwind |
| ----------------------------------- | ------- | ---------------- | -------------- |
| TanStack Router SPA                 | Pass    | Pass             | Pass           |
| React Router basic SPA              | Pass    | Pass             | Pass           |
| React Router explicit framework SPA | Pass    | Pass             | Pass           |
| React Router explicit framework SSR | Pass    | Pass             | Pass           |
| React Router file framework SPA     | Pass    | Pass             | Pass           |
| React Router file framework SSR     | Pass    | Pass             | Pass           |

Each application was freshly scaffolded and independently installed, then ran local-schema
codegen, formatting, formatting verification, type-aware Oxlint, 56 shipped regression tests,
route generation where applicable, TypeScript 7 checking and a production build. The retained
local run is `/tmp/arsi-matrix-wsU0CZ/results.json`, with one log per combination beside it.
Run `pnpm verify:templates` to reproduce the matrix; temporary logs are not published artifacts.

Root checks cover 76 tests, typed GraphQL variable contracts, lint and formatting. A later
error-helper correction has dedicated regressions and passed generated React Router lint/typecheck.
The React Router file/SSR shadcn representative also passed `build:staging`.

After the matrix run, Mantine gained its Dates stylesheet and standard PostCSS breakpoint
variables; the representative TanStack/Mantine app passed lint and a covering production build.
Browser testing found and fixed a shadcn form issue where blur validation moved the submit
button during a click. Validation now runs on change and submission; the generated React Router
shadcn app passed lint and typecheck again after that fix.

Chromium smoke checks passed for TanStack/Mantine SPA and React Router file/SSR shadcn:

- Empty-form validation, corrected submission and success notifications.
- Reset cancellation/confirmation, Escape dismissal and focus return.
- Dark/system theme selection and persistence across reloads.
- URL-backed table filtering, reload, empty results and reset.
- Mobile layout without horizontal overflow, no nested buttons, and no console, page or
  failed-network-response errors.

The reproducible harness is `scripts/ui-smoke.mjs`. These checks cover representative UI flows;
they do not exercise every component in the shadcn catalog.

The public CLI passed a complete install/format/Git smoke test in
`/tmp/arsi-cli-integrated-20260909`: branch `dev`, initial commit `chore: scaffold frontend`,
clean working tree. An existing destination was rejected without overwriting its files.
Package dry-run inspection checked template dotfiles, generated types, regression tests and
upgrade documentation, and excluded installed dependencies, private environment files and editor state.

The CI workflow repeats root checks, the generated matrix and package inspection. It has been
added locally; a hosted CI run is not part of this verification.

## Scope of the evidence

The examples and codegen use local demo data/schema. Transport tests exercise mocked HTTP,
uploads, error envelopes, cancellation and CSRF recovery. Real application authentication,
cookie/CORS settings and production schemas still need integration checks during each migration.
Cookie-authenticated SSR requires a request-scoped cookie adapter as described in the upgrade guide.

The runtime used for builds was Node 24.12. The local standalone pnpm 10.29.3 reports its
embedded Node 20.11.1 and emits an engine warning; application scripts ran on Node 24.12.
