# S4 Testing for Existing Apps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An app without tests can follow one guide section to get the starter's harness. Every
generated app reports coverage with `test:coverage`, and has a manual Playwright workflow.

**Architecture:** The base `vitest.config.ts` gets a `coverage` block (v8, report only, no
thresholds). The base `package.json` gets `test:coverage`. A new base workflow,
`.github/workflows/e2e.yml`, runs on `workflow_dispatch` only: it installs Chromium, then runs
`test:e2e` (build + Playwright against the fake API). `bin/scaffold.js` already rewrites `ci.yml`
for npm and Yarn; that rewrite becomes a loop over both workflow files. The upgrade guide gets a new
section, "Add tests to an existing app", that walks the testing ladder T0–T4.

**Tech Stack:** Vitest 5.1, `@vitest/coverage-v8` 5.1, Playwright 1.65, GitHub Actions.

**Spec:** Linear RIN-411, and S4 plus "Testing ladder" in
`docs/superpowers/plans/2026-12-11-portfolio-alignment.md`.

**Order (user, 2026-12-11):** Tasks 1, 2 and 2b go first. Task 3 (the guide) waits for RIN-455 (S4b:
MSW replaces `stubFetch`, and Laravel rules move into one backend adapter), so the guide documents the
final harness and apps migrate once.

## Global Constraints

- `@vitest/coverage-v8` uses the same range as `vitest` (`^5.1.2`). Its 5.1.2 must be more than a
  day old at install time (pnpm 12 `minimumReleaseAge`). If it isn't, use `^5.1.1`.
- Coverage is report only: no `thresholds`, and CI never fails on a percentage.
- The quality workflow (`ci.yml`) runs `test:coverage` in place of `test`, so the summary appears in
  the CI log. It runs the same tests, so it adds no new failure mode except a coverage crash.
- `e2e.yml` has no `push` or `pull_request` trigger. It uploads `playwright-report/` as an artifact.
- npm and Yarn scaffolds must not contain `pnpm` in either workflow (as `ci.yml` today).
- No release: S4 ships with the next patch release, like S2 and S3.

## Review Focus

1. **Coverage scope.** `include: ['app/**/*.{ts,tsx}']`, `exclude`: `app/gql/**` (codegen output),
   `app/routeTree.gen.ts` (TanStack Router output), `app/test/**` (harness), `**/*.test.{ts,tsx}`,
   `**/*.d.ts`. Routes stay in, so the report shows which screens have no test. Reporters:
   `text-summary` (CI log), `html` (local, `coverage/`, already in `.gitignore`).
2. **e2e in CI with `forbidOnly` and `retries: 1`.** `playwright.config.ts` already switches on
   `process.env.CI`, and the `github` reporter annotates failures. No config change is planned.
3. **The fake API's origin in CI.** `e2e/fake-api.ts` reads `VITE_BASE_URL` from `.env` files and
   falls back to `http://localhost:8000`. CI has no `.env`; the build must fall back to the same
   origin, or the fake API never intercepts. Task 4 proves this on a clean checkout (no `.env`).
4. **Proving the manual workflow on GitHub.** `workflow_dispatch` only runs on GitHub, and `act` is
   not installed. Task 5 needs the user's choice: push one generated app to a private scratch repo
   and dispatch, or accept a local run of the same steps.
5. **Guide accuracy.** Every file the guide tells people to copy must exist in the templates with
   that path and name. Task 3 checks each path with `ls`.

---

### Task 0: Branch

- [x] **Step 1:** `git switch -c feat/test-retrofit master`. `git status` is clean.

### Task 1: `test:coverage`

**Files:**

- Modify: `templates/base/package.json` (scripts, devDependencies)
- Modify: `templates/base/vitest.config.ts` (`test.coverage`)
- Modify: `templates/base/.github/workflows/ci.yml` (`pnpm run test` → `pnpm run test:coverage`)
- Modify: `tests/scaffold.test.js` (assertions)
- Modify: `scripts/verify-templates.js:53` (`['run', 'test']` → `['run', 'test:coverage']`)
- Modify: `docs/stack.md` (add `@vitest/coverage-v8`)

- [x] **Step 1: Failing test.** In `tests/scaffold.test.js`, where the pnpm scaffold checks
      `pkg.scripts['test:e2e']`, add
      `expect(pkg.scripts['test:coverage']).toBe('vitest run --coverage')` and
      `expect(pkg.devDependencies['@vitest/coverage-v8']).toBe(pkg.devDependencies.vitest)`.
      Run `pnpm test tests/scaffold.test.js`: FAIL.
- [x] **Step 2:** Add the script and the dependency. Add to `vitest.config.ts`:

  ```ts
  // Report only: `pnpm test:coverage` prints a summary and writes coverage/index.html.
  coverage: {
    provider: 'v8',
    include: ['app/**/*.{ts,tsx}'],
    exclude: ['app/gql/**', 'app/routeTree.gen.ts', 'app/test/**', '**/*.test.{ts,tsx}', '**/*.d.ts'],
    reporter: ['text-summary', 'html'],
  },
  ```

- [x] **Step 3:** Switch `ci.yml` and `verify-templates.js` to `test:coverage`. Add
      `@vitest/coverage-v8` to `docs/stack.md`. Check that `pnpm check:versions` knows the new
      package (add it if the script keeps its own list).
- [x] **Step 4:** `pnpm test`, `pnpm lint`, `pnpm format:check` pass.
- [x] **Step 5: Commit** `feat(template): report coverage with test:coverage (RIN-411)`.

### Task 2: Manual e2e workflow

**Files:**

- Create: `templates/base/.github/workflows/e2e.yml`
- Modify: `bin/scaffold.js:108-125` (rewrite every workflow, not only `ci.yml`)
- Modify: `tests/scaffold.test.js` (pnpm: `e2e.yml` exists, has `workflow_dispatch`, no `push`;
  npm/Yarn: neither workflow contains `pnpm`)

- [x] **Step 1: Failing tests** for the assertions above. Run: FAIL (file missing).
- [x] **Step 2:** Write `e2e.yml`:

  ```yaml
  name: End-to-end tests
  on:
    workflow_dispatch:

  permissions:
    contents: read

  jobs:
    e2e:
      runs-on: ubuntu-latest
      timeout-minutes: 20
      steps:
        - uses: actions/checkout@v7
        - uses: pnpm/action-setup@v6
        - uses: actions/setup-node@v7
          with:
            node-version: '26.15.0'
            cache: pnpm
        - run: pnpm install --frozen-lockfile
        - run: pnpm exec playwright install --with-deps chromium
        - run: pnpm run test:e2e
        - uses: actions/upload-artifact@v7
          if: always()
          with:
            name: playwright-report
            path: playwright-report/
            retention-days: 14
  ```

- [x] **Step 3:** In `bin/scaffold.js`, move the workflow rewrite into a loop over `ci.yml` and
      `e2e.yml`. Add one rule for the new line: `pnpm exec ` → `npx ` (npm) or `yarn ` (Yarn).
- [x] **Step 4:** `pnpm test` passes. Read a generated npm `e2e.yml` and a Yarn one by eye.
- [x] **Step 5: Commit** (with 2b, one commit) `feat(template): add a manual e2e workflow and save Actions minutes (RIN-411)`.

### Task 2b: Save Actions minutes (user, 2026-12-11)

The account is on GitHub Free (2,000 minutes a month, shared across all repos). The quality workflow
is the main cost, not the manual e2e workflow.

**Files:**

- Modify: `templates/base/.github/workflows/ci.yml` (triggers, `concurrency`)
- Create: `templates/base/.husky/pre-push` (`pnpm test`)
- Modify: `bin/scaffold.js` (rewrite `pre-push` for npm and Yarn, like the workflows)
- Modify: `tests/scaffold.test.js`

- [x] **Step 1: Failing tests.** pnpm scaffold: `ci.yml` pushes only to `dev`, `main`, `master`,
      `staging` and `production`; has `concurrency` with `cancel-in-progress: true`; has
      `paths-ignore` with `**/*.md` and `docs/**` on both triggers. `.husky/pre-push` exists and runs
      `pnpm test`. npm/Yarn scaffolds: `pre-push` doesn't contain `pnpm`.
- [x] **Step 2:** Change `ci.yml`:

  ```yaml
  on:
    push:
      branches: [dev, main, master, staging, production]
      paths-ignore: ['**/*.md', 'docs/**']
    pull_request:
      paths-ignore: ['**/*.md', 'docs/**']

  concurrency:
    group: ${{ github.workflow }}-${{ github.ref }}
    cancel-in-progress: true
  ```

- [x] **Step 3:** Add `.husky/pre-push` with `pnpm test` (unit and component tests only; e2e stays
      manual). `bin/scaffold.js` writes it per package manager next to the other hooks.
- [x] **Step 4:** `pnpm test` passes. In a generated app, `git push` to a local bare remote runs the
      tests, and a failing test stops the push.
- [x] **Step 5:** Committed with Task 2.
      Proof (2026-12-11): in a generated tanstack-router app, a push with passing tests went
      through (83 tests); a push with a failing test stopped with `husky - pre-push script failed`
      and the bare remote kept the previous commit.
- [x] **Step 6:** The guide's T4/CI text (Task 3) names the fallbacks if minutes still run out: a
      self-hosted runner (private repos only), or making a repo public.

### Task 3: Upgrade-guide section (done after RIN-455, 2026-12-11)

**Files:**

- Modify: `docs/upgrade-guide.md`: new `## 7. Add tests to an existing app` before "Verify and keep
  an upgrade record", which becomes section 8. Update the two "section 7" references (lines 144, 194).
- Modify: `templates/base/AGENTS.md` and `templates/base/README.md`: mention `test:coverage` and the
  manual e2e workflow where the test commands are listed.

Contents of the new section, one subsection per rung:

- **T0 Harness.** What to copy, by layer: base `vitest.config.ts` and `app/test/` (`setup.ts`,
  `fetch.ts`, `query-client.ts`, `index.ts`); the routing layer's `app/test/render.tsx`; the UI
  layer's `app/test/test-providers.tsx`; `playwright.config.ts`, `e2e/fixtures.ts`, `e2e/fake-api.ts`;
  the `test`, `test:coverage`, `test:e2e` scripts, the dev dependencies, and both workflows. A table
  maps each starter routing (`basic-spa`, `rr-graphql-rq`, `rr-fs-graphql-rq`, `tanstack-router`)
  and UI (`mantine`, `shadcn-tailwind`, `tailwind`) to its folder.
- **T1 Shared regressions.** Copy the four transport tests with the transport (section 1).
- **T2–T3 What to write first.** The order: session expiry and the auth guard (`Unauthenticated.`
  goes to sign-in; 403 does not sign out), then critical forms (valid submit, field errors, 422 and
  a GraphQL error), then payment return pages, then filtered lists, then pure logic. Each item names
  the starter test to copy from (for example `viewer-queries.test.tsx`, `data-example.test.tsx`).
- **T4 End-to-end.** Register operations with `api.handle`, `signIn()`, and run the manual workflow
  (or `pnpm test:e2e` locally) before each deploy.
- **Coverage.** Run `pnpm test:coverage` before and after; record the summary in the upgrade record.
  No thresholds. Tests come before refactors (playbook P3 before P4–P6).

- [x] **Step 1:** Write the section. Check every path in it with `ls` against `templates/`.
- [x] **Step 2:** `pnpm format:check` passes.
- [x] **Step 3: Commit** `docs(upgrade): add tests to an existing app (RIN-411)`.

Written against the MSW harness (RIN-455): copy table per layer, transport and adapter tests, the
first-tests order (session expiry, critical forms, payment return pages, filtered lists, pure
logic) with a model test for each, e2e journeys and the manual workflow, CI and coverage, and the
minute fallbacks. Every cited path checked with `test -e` against `templates/`. The two "section 7"
references now say section 8.

### Task 4: Verify the matrix

- [x] **Step 1:** `pnpm verify:templates --output <scratch>/s4` (all 18; each now runs
      `test:coverage`). Expected: all pass, and each log has a coverage summary.
- [x] **Step 2:** `pnpm verify:browser <scratch>/s4`.
- [x] **Step 3:** For one app per routing (`basic-spa-tailwind-spa`, `rr-graphql-rq-mantine-spa`,
      `rr-fs-graphql-rq-shadcn-tailwind-ssr`, `tanstack-router-mantine-spa`), with no `.env`, run
      `CI=1 pnpm run test:e2e`. Expected: all pass.
- [x] **Step 4:** `pnpm verify:templates --package-manager npm --routing basic-spa --ui tailwind`.
- [x] **Step 5: Commit** the plan's ticks: `docs(plan): record S4 verification (RIN-411)`.

Results (2026-12-11; `/tmp` was out of inodes from older matrix runs, so output went to
`~/.cache/arsi-s4-matrix`): 18/18 pass, each log has a coverage summary (tanstack-router-mantine:
81% lines). `verify:browser` passes. `CI=1 pnpm run test:e2e` with no `.env`: 4/4 apps pass (4 tests
each) and write `playwright-report/`, so the fake API's fallback origin matches the build's. npm
basic-spa-tailwind passes with coverage. Yarn not run (no Yarn here, as in S3).

### Task 5: The workflow on GitHub (needs the user)

- [x] **Step 1:** _User decision:_ push one generated pnpm app (`rr-fs-graphql-rq-shadcn-tailwind-ssr`)
      to a new private scratch repo and run `gh workflow run e2e.yml`, or accept Task 4 Step 3 as the
      proof. If pushed: `gh run watch` until it passes, check the `playwright-report` artifact, then
      the user deletes the scratch repo.
- [x] **Step 2:** Update S4 in the portfolio plan (done, with the date and this plan's name), merge
      `feat/test-retrofit` into master locally (no push, as S2 and S3), and comment on RIN-411.

Decision (user, 2026-12-11): no run on GitHub. The local `CI=1 pnpm run test:e2e` runs (no `.env`,
one app per routing) are the proof. The first real dispatch in an app will be the first GitHub run.
