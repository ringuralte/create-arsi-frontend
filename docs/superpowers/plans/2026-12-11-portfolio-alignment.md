# Frontend portfolio alignment plan

> **For agentic workers:** This is a portfolio roadmap, not a task-level plan. Each app section is an
> ordered checklist with "done when" checks. Before starting an app, write its task-level plan with
> superpowers:writing-plans in that app's repo (`docs/superpowers/plans/`), then execute it with
> superpowers:subagent-driven-development or superpowers:executing-plans. One app per branch.

**Goal:** Bring every frontend we keep in `~/Projects` onto one baseline, arsi-frontend-starter 3.x.
They should share runtime, package manager, tooling, structure, data patterns and a test suite. We
also decide which apps to archive.

**Architecture:** The starter is the reference. First we refresh the starter (M0), so the baseline is
current and covers effects, query keys and testing. Then apps move in waves through the same
playbook (P0–P7). Tests are written before refactors, so each upgrade has a safety net. The five
bookshelf apps share one codebase, so we consolidate them instead of aligning each one.

**Tech stack (baseline):** Node 26 LTS, pnpm 12, TypeScript 7, Vite 8, React 19.3 with React
Compiler, React Router 8.5 or TanStack Router 1.171, TanStack Query 5 and the starter's own fetch client (graphql-request
7 until each app aligns; see RIN-466). UI is
Mantine 9, or shadcn on Base UI with Tailwind 4. Tooling is Oxlint 1.97 with tsrs, and Oxfmt.
Tests use Vitest 5, Testing Library and Playwright. Hooks use Husky, lint-staged and commitlint.

**Spec:** The user's request of 2026-12-11, `docs/stack.md` and `docs/upgrade-guide.md`.

**Linear:** project "Frontend alignment (starter 3.x)" (P-RIN-23), with the shared document
"Baseline, playbook and testing ladder". Issues: M0 RIN-408–413 (S1–S6). M1 RIN-414–425: triket
414, om-om 415, rosewood 416, willowsfarm 417, cog 418, roma 419, web-enila 420, cms-enila 421,
accounts-and-treasury 422, cms-vanglaini-v3 423, aizawl-club 424, qr-menu 425. M2 RIN-426–428:
library-aics 426, bookshelf-atc 427, the three dormant forks 428. M3 RIN-429–445: web-bumro 429,
tv-web-bumro 430, desktop-bumro 431, tv-bumro 432, synod-v2 433, web-vanglaini 434, website-cyma 435,
adventist 436, chico 437, leitlangpui 438, aizawl-garbo 439, gofutsal 440, spiknik 441, cms-aics 442,
web-aics 443, bn-college-v2 444, zsl-kot 445. M4 RIN-446–452: medlab 446, allevia-care 447,
hunruat 448, maipawl/opd/puc 449, pne 450, website-arsi 451, gccourier 452. Archive decision RIN-453. Unsaved work across repos (do first) RIN-454.

**Audit data:** I collected this on 2026-12-11 from local working trees, without fetching. The
git "behind/ahead" counts are against the last fetch. The `pnpm audit` results are from the
2026-12-09 status in `~/Projects/PROJECTS_SUMMARY.md`.

## Working across sessions

Each issue is picked up in its own session, often days apart. Every session uses the same steps.

**Start.** The user names an issue ("work on RIN-4xx"). Read, in order: the Linear issue and its
comments, this file's section for the app, the task plan if one exists
(`<repo>/docs/superpowers/plans/`), then `git status` and `git log --oneline -10` in the repo.

- No task plan yet: write one first with superpowers:writing-plans, in that repo's
  `docs/superpowers/plans/`. Post its path as a Linear comment and get the user's review before
  changing code. `2026-12-11-starter-3.0.3-release.md` (RIN-408) is the model.
- A task plan exists: switch to the branch it names and resume at its first unchecked step.

**During.** Move the issue to In Progress. Work on a branch, never directly on `dev`, `master` or
`production`. Tick plan steps as they finish, and commit each finished task with its ticks.

**End, even mid-task.** Commit finished tasks. Post a Linear comment: what's done, the branch and
last commit, the next step, and anything waiting on the user. Tick the issue's checklist items that
are fully done. An issue is Done only when its "done when" check passes on the merged or released
code.

**Always.** Ask before any push, merge, tag, publish or deploy. Write tests before refactors (P3
before P4–P6). Don't touch rosewood (on hold), zsl-kot's `data/` or `.env`, or ask-mizoram (the
user writes it). Save unsaved work first: RIN-454 lists the repos at risk.

## Global constraints

- Node: latest 26.x LTS (26.15.0 on 2026-12-11). `engines.node` as the starter sets it (`>=26.14.0` today).
- pnpm: npm's `latest` tag (12.29.0 on 2026-12-11). Never commit a `minimumReleaseAgeExclude` list.
- TypeScript: `typescript@^7.0.2` with `tsc`. Exceptions only where a tool still needs the TS 6
  API: use the side-by-side alias from upgrade guide §4 and record why. Known exceptions:
  Astro (`@astrojs/check`, RIN-355), Next.js 13 (gccourier), Vue 2/Nuxt 2.
- No ESLint, Prettier, Antfu or new Apollo Client code. New tests use `stubFetch`, not MSW.
- One branch and one PR per app. Don't push `dev` or `production` without the user's go-ahead.
- SSR apps: install Node 26 on the server (or Docker `FROM node:26`) before deploying a Node 26 build.
- rosewood: on hold. The user asked to leave it alone for now.
- zsl-kot: work from `/mnt/c/Users/p4rin/Projects/zsl-kot`. Never touch its `data/` or `.env`.
- ask-mizoram is out of scope. It is a hand-written learning project, and the user writes its code.
- Plans carry no durations or target dates.

## Review focus

These are the inputs most likely to hurt real users, with no test that covers them yet:

1. **Session expiry after the transport swap.** Lighthouse sends `Unauthenticated.` with HTTP 200, and
   Sanctum sends 419. Users must reach sign-in once, with no logout on 403/500 and no loop. Each
   app gets a component test with `graphqlError('Unauthenticated.')` and an e2e session-expiry test.
2. **SSR build on an old server Node.** A Node 26 build started by PM2 or systemd on Node 24 can crash
   or behave differently. Each SSR app's P1 includes `node -v` on the host before deploying.
3. **Payment return pages.** Razorpay or PhonePe success, failure and process-payment routes
   (triket, gofutsal, aizawl-garbo, enila, web-vanglaini, allevia-care, bumro) must still show
   the right state. Each gets an e2e test against the fake API.
4. **Stale lists after key refactors.** Moving inline keys into factories can miss an invalidation.
   Each mutation test asserts that the affected list or detail refetches.
5. **Timing changes from removing effects.** Focus, scroll restoration, payment scripts and video
   players start at different moments. Each removed effect keeps a component test around the behavior.

---

## Baseline (target state)

**B1 Runtime and package manager.** Node 26 LTS, pinned the starter's way (Volta today, its
replacement after S5). pnpm 12 with settings in `pnpm-workspace.yaml` and `allowBuilds`.
`pnpm-lock.yaml` is the only lockfile. CI uses `pnpm/action-setup@v6` and `actions/setup-node@v7`.

**B2 Compiler and build.** `typescript@^7`, with no `@typescript/native-preview`, `baseUrl` or compiler
plugins. Vite 8 and `@vitejs/plugin-react` 6. React Compiler goes in through the Babel preset. React 19.3.

**B3 Tooling.** Oxlint 1.97+ with `tsrs` and Oxfmt 0.82, using the starter's `.oxlintrc.json` and
`.oxfmtrc.json`. Husky, lint-staged and commitlint come from the starter. Standard scripts: `dev`,
`build`, `typecheck`, `lint`, `lint:fix`, `format`, `format:check`, `check`, `test`,
`test:watch`, `test:e2e`, `codegen`, plus `build:production`/`build:staging` and SSR `start`.
`.github/workflows/ci.yml` is the quality gate. `AGENTS.md` (Project section filled in),
`CLAUDE.md` (`@AGENTS.md`) and `.claude/settings.json` come from the starter base template.
When an app moves from Prettier, put the one-off reformat commit in `.git-blame-ignore-revs`.

**B4 Structure.** Code lives in `app/` with the alias `~/*`. Features live in `app/features/<feature>/`
(`<feature>-queries.ts`, `graphql.*.ts`, `schema.*.ts`, forms, hooks). Shared code goes in
`app/lib`, `app/hooks` and `app/components`. Vendored shadcn stays in `app/components/ui`.
React Router file routes use `route.tsx` with support files colocated beside it. TanStack
support files get a `-` prefix. Filenames are kebab-case. Apps on `src/` move to `app/` in one
mechanical commit (`git mv`, alias rewrite, config globs); `pnpm typecheck` proves it.

**B5 Data.** Use the starter transport: `app/lib/graphql-client.ts` with its tests, `query-client.ts`
(`createQueryClient`/`getQueryClient`) and `auth-error.ts`. Every feature exports a key factory and
`queryOptions` builders from `<feature>-queries.ts`:

```ts
export const memberKeys = {
  all: ['members'] as const,
  lists: () => [...memberKeys.all, 'list'] as const,
  list: (filters: MemberFilters) => [...memberKeys.lists(), filters] as const,
  details: () => [...memberKeys.all, 'detail'] as const,
  detail: (id: string) => [...memberKeys.details(), id] as const,
}
```

Components and loaders call `useQuery(memberListOptions(filters))` or `ensureQueryData(...)`.
No `queryKey` array appears outside a queries file. Mutations invalidate `memberKeys.lists()` or
the exact detail key. `queryFn` forwards `signal`. URL state uses nuqs on React Router and
`validateSearch` on TanStack Router. Apollo apps move to Query deliberately, feature by feature.

**B6 Effects.** An effect only syncs React with something outside it: a browser API, a
subscription, a timer or a non-React widget. Derived values are computed in render. Fetching uses
loaders or Query. User actions are handled in event handlers. Resets use `key`. External stores
use `useSyncExternalStore`. Lint enforces `react/set-state-in-effect`,
`react/no-deriving-state-in-effects` and `react/exhaustive-deps` (after S2).

**B7 Tests.** Use the testing ladder below. T0–T3 run in CI, and T4 runs before each deploy.

**B8 Security.** `pnpm audit --prod` shows no critical or high advisories. Any that remain are
recorded with a reason.

## Playbook (per app, in order)

- **P0 Prepare.** Commit or park uncommitted work with the user's OK, pull, then branch
  `chore/align-starter-3`. Save a baseline: `pnpm lint > /tmp/<app>-before.txt` and a list of
  versions.
- **P1 Runtime and package manager.** Follow upgrade-guide "Move from pnpm 10 to pnpm 12" and
  "Move from Node 24 to Node 26". npm apps: run `pnpm import`, delete `package-lock.json`, then
  `pnpm install`. Update CI, deploy workflows, Dockerfiles and the server's Node.
  _Done when_ `pnpm install --frozen-lockfile` and `pnpm build` pass on Node 26 locally and in CI.
- **P2 Tooling and test harness.** Install Oxlint 1.97 with tsrs and Oxfmt, using the starter
  configs. Remove ESLint and Prettier. Add hooks, standard scripts, the CI quality gate, agent files
  and T0/T1 (below). _Done when_ `pnpm check` and `pnpm test` pass, and the tsrs floating-promise
  probe from the upgrade guide reports exactly one error.
- **P3 Characterization tests.** Write the app's T2–T4 tests listed in its section, against
  current behavior, before refactoring. _Done when_ they pass on the unrefactored code.
- **P4 Compiler and framework.** Move to TS 7, Vite 8, React 19.3 and React Compiler, then the
  latest router (React Router 7 → latest 7 with future flags → 8.5; TanStack Router 1.171+).
  Upgrade UI majors only where an app is behind. Do the B4 structure move here.
  _Done when_ `typecheck`, `build` and P3's tests pass, and a browser smoke test is clean.
- **P5 Data layer.** Adopt the starter transport, key factories and `queryOptions`, targeted
  invalidation and URL state (B5). _Done when_ this prints nothing:
  `grep -rnE "queryKey:\s*\[" app --include='*.ts' --include='*.tsx' | grep -vE -- '-(queries|keys)\.ts:'`
- **P6 Effects.** Fix the lint findings, then review each remaining `useEffect` against B6.
  _Done when_ the effect rules are clean and every remaining effect syncs an external system.
- **P7 Security and release.** Run `pnpm audit --prod`. Deploy to staging, smoke test, merge, then
  deploy to production. Update the app's AGENTS.md and the `PROJECTS_SUMMARY.md` status row.

**An app is aligned when** B1–B8 hold, its CI quality gate is green on Node 26, its listed tests
pass, and production runs the aligned build.

## Testing ladder

- **T0 Harness.** Copy the starter's `vitest.config.ts`: `unit` runs `*.test.ts` in Node, `dom`
  runs `*.test.tsx` in jsdom. Copy `app/test/` (`setup.ts`, `fetch.ts` with
  `stubFetch`/`isOperation`/`graphqlData`/`graphqlError`, `query-client.ts`, the routing layer's
  `render.tsx` and the UI layer's `test-providers.tsx`). Add Playwright with `e2e/fixtures.ts` and
  `e2e/fake-api.ts`.
- **T1 Shared regressions.** These ship with the transport: `graphql-client.test.ts`,
  `query-client.test.ts`, `auth-error.test.ts` and `viewer-query.test.tsx`.
- **T2 Unit.** Pure logic: money, dates, invoice and price math, formatters, Zod schemas, search
  parsers, and key factories (each key includes every filter).
- **T3 Component.** Each critical form: valid submit, field errors, and server errors (422 and a
  GraphQL error). Each filtered list: the URL is written and the page resets. The auth guard:
  `Unauthenticated.` goes to sign-in, and 403 does not sign out.
- **T4 End-to-end.** Sign-in and session expiry, plus the app's core journeys and payment return
  pages, against the fake API. Run locally before every deploy.
- **CI.** T0–T3 run in the quality workflow. After S4, coverage is reported but not gated.

---

## M0 Starter (arsi-frontend-starter)

The starter is current on majors, but a patch cycle behind. It also doesn't yet state the
effect, query-key or retrofit-testing rules the apps need. npm served 3.0.2 (published 2026-12-10).

- [x] **S1 Release 3.0.3: refresh and publish.** _Released 2026-12-11._ Task plan:
      `2026-12-11-starter-3.0.3-release.md`. Bump Node 26.15.0 (pin and CI), pnpm 12.29.0
      (published 2026-12-10, outside the one-day delay), tsrs `^7.1.0-rc.3`, oxfmt 0.82.0,
      react-router 8.5.4, Vite 8.4.2, TanStack Query 5.108.7, TanStack Router 1.171.0 (its Intent skills
      start at 1.171), Mantine 9.9.1, shadcn 4.24.1, Playwright 1.66.0, jsdom 31.2.0, lint-staged
      17.7.0 and @types/node 26.6.12. Update `docs/stack.md`. Shipped without Mantine 9.9.1, Playwright 1.66.0, jsdom 31.2.0, user-event
      14.6.15, @types/node 26.6.12 and tsrs rc.3: they were under a day old on release day, and the
      user chose not to wait (next patch cycle). Run `pnpm verify:templates` (all 18) and
      `pnpm verify:browser`, then tag v3.0.3. _User:_ `npm login`, then `npm publish`.
      _Done when_ `npm view create-arsi-frontend version` prints 3.0.3.
- [x] **S2 Effect policy.** In `templates/base/.oxlintrc.json`, add
      `"react/no-deriving-state-in-effects": "error"` and raise `react/exhaustive-deps` to `"error"`.
      `set-state-in-effect` is already on through `correctness`. Add an "Effects" section to the
      base `AGENTS.md` (B6 wording), and an "Audit effects" step to the upgrade guide. _Done when_ all
      18 generated apps pass lint, and a fixture with derived state in an effect fails.
      Done 2026-12-11 on branch `feat/effect-policy` (task plan `2026-12-11-effect-policy.md`):
      18/18 apps pass, and `tests/effect-rules.test.js` proves the fixtures. Ships with the next
      patch release.
- [x] **S3 Query-key convention and check.** Add B5's factory rule to the base `AGENTS.md` and the
      upgrade guide. Spike: load `@tanstack/eslint-plugin-query` through Oxlint `jsPlugins` (alpha,
      not semver), with `@tanstack/query/exhaustive-deps` and `@tanstack/query/prefer-query-options`
      set to `error`. Adopt it if it runs on the 18 apps without crashes. Otherwise ship P5's grep as a
      `lint:query-keys` script. _Done when_ one of the two runs in the generated CI.
      Done 2026-12-11 on branch `feat/query-keys` (task plan `2026-12-11-query-key-check.md`): the
      plugin plus a local `query-keys/no-inline-query-key` rule run in `pnpm lint`; 18/18 apps pass
      and an inline key fails a generated app's lint. No grep script needed. Ships with the next
      patch release.
- [x] **S4 Testing for existing apps.** Add an upgrade-guide section, "Add tests to an existing app"
      (T0–T4: what to copy, what to write first). Add a `test:coverage` script with
      `@vitest/coverage-v8` (report only). Add an optional `e2e.yml` workflow (`workflow_dispatch`)
      that runs Playwright against the build. _Done when_ a generated app runs `pnpm test:coverage`,
      and the manual e2e workflow passes.
      2026-12-11 (task plan `2026-12-11-test-retrofit.md`), merged to master locally: coverage,
      manual `e2e.yml`, the guide's section 7, and (user, GitHub Free minutes) CI only on
      dev/main/master/staging/production and PRs with `paths-ignore` and `concurrency`, plus a
      `pre-push` hook running `pnpm test`. 18/18 apps pass; `CI=1 pnpm run test:e2e` passes on one
      app per routing. The user accepted the local run instead of a GitHub run. Ships with the next patch release.
- [x] **S4b MSW harness and backend adapter (RIN-455).** User decision 2026-12-11: MSW 3 replaces
      `stubFetch`, and Laravel rules move into `app/lib/backend/laravel.ts` so other tests stay
      backend-neutral (`sessionExpired()`, `validationError()`, …). Task plan
      `2026-12-11-msw-backend-adapter.md`. Merged to master locally; 18/18 apps pass. Ships with
      the next patch release.
- [x] **S5 Replace Volta.** Volta has been unmaintained since November 2025, and its maintainers
      point to mise. Compare pnpm `devEngines.runtime` (`onFail: "download"` stores the exact Node
      version and checksum in the lockfile) with a `.node-version` file read by mise, fnm and
      `actions/setup-node` (`node-version-file`). Pick one, then update `bin/cli.js` (Volta pinning),
      the templates, CI and the upgrade guide. _Done when_ a fresh scaffold, CI and a server deploy
      all get Node 26.15 without Volta.
      Done 2026-12-14 (RIN-412): `.node-version` chosen; task plan `2026-12-11-node-version-file.md`.
      Scaffolds and CI read `.node-version`; the CLI no longer pins with Volta (`--skip-volta` is
      ignored until 4.0). 18/18 apps pass. A generated SSR app built and served on mise's Node
      26.15.0 stands in for the server; real servers move per app (Linear notes on each app issue)
      and in RIN-413. Merged to master locally; ships with 3.0.4.
- [x] **3.0.4 release (RIN-456).** Published 2026-12-14 with S2, S3, S4, S4b and S5, plus the
      dependency refresh (newest versions at least a day old). CI's Yarn check found Yarn apps need
      `eslint` listed for the TanStack Query lint plugin; fixed before release. Plan
      `2026-12-14-starter-3.0.4-release.md`; the user's full-repo review follows the release.
- [x] **3.1.0 release (RIN-457).** Published 2026-12-15 with the fixes from the full-repo review
      (RIN-458 to RIN-464, part of RIN-465) and the local fetch client that replaces
      graphql-request (RIN-466). Apps take the new client at their own alignment issue: follow
      the upgrade guide section "Replace graphql-request". Plan
      `2026-12-14-starter-3.1.0-release.md`.
- [ ] **S6 3.2 SSR deploy reference.** This was already planned. Write one documented deploy shape
      (systemd or PM2 behind nginx, or Docker) for SSR apps, so per-app Makefiles, Dockerfiles and
      `ecosystem.config.cjs` files converge. _Done when_ the guide has the reference, and one app
      (om-om) follows it.

## Triage

Activity is the last commit and the number of commits in the past 12 months. I can't see which
dormant apps are still live, so their keep-or-archive call is yours.

| App                                                                          | Activity                           | Stack today                               | Recommendation                                             | Milestone |
| ---------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------- | ---------------------------------------------------------- | --------- |
| om-om-rentals/web-om-om                                                      | 2026-12-10 · 533                   | RR 8.5, pnpm 12, Node 26, tsrs            | Finish alignment                                           | M1        |
| rosewood/website-rosewood                                                    | 2026-12-10 · 13                    | RR 8.5, pnpm 12, tsrs (local branch)      | On hold (user)                                             | M1        |
| triket/website-triket                                                        | 2026-12-04 · 277                   | RR 8.3, pnpm 10, 2 critical / 9 high      | Align, security first                                      | M1        |
| willowsfarm                                                                  | 2026-11-23 · 98                    | RR 8.3, pnpm 10, SQLite                   | Align                                                      | M1        |
| church-of-god/web-cog                                                        | 2026-10-26 · 40                    | RR 8.3, pnpm 10                           | Align                                                      | M1        |
| roma/website-roma                                                            | 2026-11-05 · 133                   | RR 8.3, pnpm 10, 72 effects               | Align                                                      | M1        |
| enila/web-enila                                                              | 2026-11-24 · 36                    | RR 8.5, pnpm 10                           | Align                                                      | M1        |
| enila/cms-enila                                                              | 2026-11-23 · 33                    | RR 8.5, Mantine 9, pnpm 10                | Align                                                      | M1        |
| accounts-and-treasury/web                                                    | 2026-12-02 · 53                    | RR 8.5, Mantine 9, pnpm 10                | Align                                                      | M1        |
| vanglaini/cms-vanglaini-v3                                                   | 2026-10-20 · 169                   | TanStack 1.170, Mantine 9, pnpm 10        | Align                                                      | M1        |
| aizawl-club/website-aizawl-club                                              | 2026-12-03 · 45                    | Astro 7, TS 6, pnpm 10                    | Align                                                      | M1        |
| qr-menu                                                                      | 2026-11-19 · 18                    | RR 8.5 + Hono API, pnpm 10, **no remote** | Align                                                      | M1        |
| aics/library-aics                                                            | 2026-09-09 · 46                    | TanStack, Mantine 9, Apollo, pnpm 10      | Bookshelf reference                                        | M2        |
| atc/bookshelf-atc                                                            | 2026-09-28 · 108                   | TanStack 1.82, Apollo, npm, ESLint        | Consolidate                                                | M2        |
| cyma/bookshelf-cyma, cls-academy/cls-library-web, bookshelf/web-bookshelf-v2 | 2025-08 to 2025-11 · 0             | Mantine 7, Apollo 3, npm                  | Consolidate or archive                                     | M2        |
| bumro/web-bumro                                                              | 2026-09-25 · 370                   | RR 7.13, TS 6 + tsgo                      | Align                                                      | M3        |
| bumro/tv-web-bumro                                                           | 2026-09-24 · 47                    | React, TS 6 + tsgo, 19 behind             | Align                                                      | M3        |
| bumro/desktop-bumro                                                          | 2026-09-25 · 152                   | Electron, RR 7.13, ESLint                 | Align                                                      | M3        |
| bumro/tv-bumro                                                               | 2026-05-21 · 5                     | SolidJS, npm, 22 uncommitted              | Tooling only                                               | M3        |
| synod-v2/website-synod                                                       | 2026-08-31 · 4                     | RR 8.3, TS 7 alias, 0 tests               | Align                                                      | M3        |
| vanglaini/web-vanglaini                                                      | 2026-10-20 · 21                    | RR 7.13, npm, ESLint                      | Align                                                      | M3        |
| cyma/website-cyma                                                            | 2026-07-28 · 151                   | RR 7.9, two lockfiles, 107 inline keys    | Align                                                      | M3        |
| adventist/web-adventist                                                      | 2026-05-21 · 69                    | RR 7.9, Node 22                           | Align                                                      | M3        |
| chico-coaching-center/web-chico                                              | 2026-02-01 · 85                    | RR 7.9                                    | Align                                                      | M3        |
| leitlangpui/website-leitlangpui                                              | 2026-07-28 · 3                     | RR 7.9, npm lock + pnpm field             | Align                                                      | M3        |
| aizawl-garbo/website-aizawl-garbo                                            | 2026-07-10 · 14                    | RR 7.6, two lockfiles                     | Align                                                      | M3        |
| gofutsal/website-gofutsal                                                    | 2026-07-29 · 24                    | RR 7.1, Vite 5, npm                       | Align                                                      | M3        |
| spiknik/website-spiknik                                                      | 2026-04-16 · 2                     | RR 7.14, TS 6, ESLint 10                  | Align                                                      | M3        |
| aics/cms-aics                                                                | 2023-09-21 · 0, **66 uncommitted** | RR DOM 6, Apollo, npm                     | Save work, then align                                      | M3        |
| aics/web-aics                                                                | 2026-04-22 · 4                     | Astro 6, Apollo, npm                      | Align (aizawl-club path)                                   | M3        |
| bn-college-v2                                                                | 2026-08-14 · 12                    | Astro 4, React 18, npm                    | Align (aizawl-club path)                                   | M3        |
| zsl-kot (Windows)                                                            | active                             | React 19 + Node server, pnpm 10, TS 6     | Align                                                      | M3        |
| medlab/website-medlab                                                        | 2025-08-29 · 0                     | RR 7.5, Node 22                           | Keep if live                                               | M4        |
| allevia-care/website-allevia-care                                            | 2025-08-05 · 0, 4 unpushed         | RR 7.1, Vite 5, Tailwind 3                | Keep if live                                               | M4        |
| hunruat/website-hunruat                                                      | 2024-11-21 · 0                     | Remix 2.11, React 18                      | Keep if live                                               | M4        |
| maipawl/website-maipawl                                                      | 2024-12-12 · 0                     | RR 7.0 SPA, React 18                      | Archive unless live                                        | M4        |
| opd/website-opd                                                              | 2024-06-13 · 0                     | Remix 2.9, 5 files                        | Archive unless live                                        | M4        |
| puc/web-puc                                                                  | 2024-11-04 · 0                     | TanStack 1.77, Mantine 7                  | Archive unless live                                        | M4        |
| power-and-electricity/website-pne                                            | 2024-12-11 · 0, **no remote**      | TanStack 1.87, Mantine 7, WIP             | Push or archive                                            | M4        |
| arsi/website-arsi                                                            | 2025-01-13 · 0                     | Astro 4, Node 18                          | Keep if deployed (small)                                   | M4        |
| gccourier/website-gccourier                                                  | 2026-04-05 · 1                     | Next 13, TS 4.9, 109 effects              | Maintenance only                                           | M4        |
| synod-v1/synod.archival.frontend                                             | 2021-12-07 · 0                     | Nuxt 2                                    | **Archive** (synod-v2 replaces it)                         | Decision  |
| hunruat/website-hunruat-v-svelte                                             | 2024-05-20 · 0                     | SvelteKit 1                               | **Archive** (Remix app replaces it)                        | Decision  |
| vanglaini/cms-vanglaini                                                      | 2023-10-22 · 0                     | Vue 2, Node 16                            | **Archive after v3 cutover**                               | Decision  |
| ringuralte                                                                   | 2021-12-21 · 0                     | Next 12                                   | **Archive**; rebuild a portfolio site separately if wanted | Decision  |
| bumro/lightning-bumro                                                        | no commits, no remote              | Lightning Blits                           | Commit and push, or delete                                 | Decision  |
| go-picnic                                                                    | empty folder                       | –                                         | **Delete**                                                 | Decision  |

Out of scope: ask-mizoram (empty, hand-written), simple-check (README only),
synod-v2/prod-build (build output), spiknik/supabase-server-spiknik, the Laravel servers and the
Flutter apps.

---

## Per-app plans

Numbers come from the 2026-12-11 audit. "Inline keys" counts `queryKey: [` written outside a
factory. "Effect findings" counts Oxlint `set-state-in-effect` and `exhaustive-deps` hits.

### M1 Wave 1: starter-aligned apps

#### om-om-rentals/web-om-om

**Today.** RR 8.5.3 SSR, shadcn/Base UI, Query. pnpm 12.28, Node 26.15, TS 7, Oxlint 1.97 + tsrs,
Oxfmt 0.74. 53 unit tests, with no component or e2e tests. 112 `queryKey`, 16 inline, 17
factories. 8 effects, 0 findings. `prod-deploy.yml` fails at SSH (publickey) and still uses
Node 24.12 with v4 actions. Production moved to a shared VPS (systemd `omom-web`).

- [ ] P1: bump pnpm to 12.29 and Oxfmt to 0.82. Delete or rewrite `prod-deploy.yml` for the VPS
      (S6 reference).
- [ ] P2: add RTL, jsdom and `app/test/` (T0/T1).
- [ ] P3: T3 for create rental (items, due date, job site), add items to a rental, record payment,
      booking create/edit, and the customer form with several phones. T4 for sign-in and session
      expiry, plus booking → convert to rental → payment → invoice PDF.
- [ ] P5: move the 16 inline keys into feature factories.
- [ ] P6: review the 8 effects. P7.
      Related: OmOm QA Feedback (P-RIN-18), OmOm Online Booking (P-RIN-19).

#### rosewood/website-rosewood (on hold)

**Today.** RR 8.5.3, Mantine 9. pnpm 12.26, TS 7, Oxlint 1.97 + tsrs on local branch `chore/tsrs`.
`dev` has 12 commits unpushed on purpose. No AGENTS.md. 5 tests. 10 inline keys, no factories.
0 effects.

- [ ] Resume only when the user says so. Then merge `chore/tsrs` and push `dev`.
- [ ] P2: add AGENTS.md from the starter, and T0/T1.
- [ ] P3: T3 for the add-item form, stock list filters and sales entry. T4 for sign-in → add
      item → record sale → stock PDF.
- [ ] P5: add factories for items, stocks and sales. P7.
      Related: Rosewood (P-RIN-22).

#### triket/website-triket (priority: security)

**Today.** RR 8.3.1 SSR on Express and PM2. Base UI, Query. pnpm 10.29, Node 24.12, TS 7, Oxlint 1.82 +
tsgolint, Oxfmt 0.67. 120 unit and component tests, 10 e2e (MSW). 63 keys, 21 inline. 23 effects,
2 findings. Audit: **2 critical / 9 high**, including react-router. The server is 19 commits behind
origin.

- [ ] P0: check RIN-216 (rollback rehearsal) first, and sync the server checkout.
- [ ] P4 first: react-router 8.5.4 and Vite 8.4, then `pnpm audit --prod`.
- [ ] P1: pnpm 12 and Node 26, including the server's Node and a PM2 restart.
- [ ] P2: Oxlint 1.97 + tsrs, Oxfmt 0.82.
- [ ] P3: add T4 for staff scan-ticket and request-refund if they're missing. Keep the existing
      MSW tests, and move them to `stubFetch` only when touched.
- [ ] P5: move the 21 inline keys. P6: 2 findings, plus review. P7.
      Related: website-triket (P-RIN-16).

#### willowsfarm

**Today.** RR 8.3.1 SSR with SQLite on the server (no GraphQL or Query). Base UI. pnpm 10.29, engines

> =24.12, TS 7, Oxlint 1.82 + tsgolint, Oxfmt 0.67. 65 tests, 3 e2e. 7 effects. Audit: 3 high
> (react-router). Docker deploy.

- [ ] P1: pnpm 12, Node 26, Dockerfile `FROM node:26`.
- [ ] P2: Oxlint 1.97 + tsrs, Oxfmt 0.82.
- [ ] P3: T3 for the admin sale, expense, batch and credit forms. T4 for public order → WhatsApp
      link, and PIN login → sale → invoice PDF.
- [ ] P4: react-router 8.5.4. P5 doesn't apply (loaders and actions). P6: review the 7 effects. P7.

#### church-of-god/web-cog

**Today.** RR 8.3.1, Base UI, Query. pnpm 10.29, Node 24.12, TS 7, Oxlint 1.82, Oxfmt 0.67. 27 tests,
3 e2e (MSW). 24 keys, 13 inline. 13 effects, 1 finding. Audit: 4 high.

- [ ] P1, P2.
- [ ] P3: T3 for the article, advertisement and circular editors. T4 for admin sign-in → publish
      article → visible on the public page.
- [ ] P4: react-router 8.5.4. P5: 13 inline keys. P6: 1 finding, plus review. P7.
      Related: web-cog (P-RIN-17).

#### roma/website-roma

**Today.** RR 8.3.1, Base UI, Query. pnpm 10.29, TS 7, Oxlint 1.82, Oxfmt 0.67. 160 tests, no e2e. 73
keys, 22 inline. **72 effects across 53 files** (0 findings), the most of any aligned app. Audit:
4 high.

- [ ] P1, P2.
- [ ] P3: T4 for public menu → order → order status, signup → restaurant account, and superadmin
      billing events. T3 for the order form.
- [ ] P4: react-router 8.5.4. P5: 22 inline keys.
- [ ] P6 (main work): sort the 72 effects into external syncs (conversations, realtime) and
      replaceable ones, and fix the replaceable ones. P7.

#### enila/web-enila

**Today.** RR 8.5.1 SSR, Tailwind 4, Query. pnpm 10.29, Node 24.12, TS 7, Oxlint 1.89, Oxfmt 0.74. 17
unit tests, with no component or e2e tests. Keys are already done: 0 inline, 17 `queryOptions`.
17 effects, 1 finding.

- [ ] P1, P2 (add RTL).
- [ ] P3: T3 for login and subscription checkout. T4 for login → subscribe (fake Razorpay) →
      payment success → watch page loads the player, and the `/m` mobile redirect.
- [ ] P4: react-router 8.5.4. P6: review 17 effects (player effects are legitimate). P7.
      Related: Enila (P-RIN-3).

#### enila/cms-enila

**Today.** RR 8.5.0, Mantine 9, Query. pnpm 10.29, TS 7, Oxlint 1.89, Oxfmt 0.74. 10 tests. Keys are
done: 0 inline, 26 `queryOptions`. 8 effects. Audit: 2 high (react-router). PascalCase route
files on `src/`.

- [ ] P1, P2.
- [ ] P3: T3 for create movie, subscription plan and push notification. T4 for login → create movie
      → upload trailer (fake upload).
- [ ] P4: react-router 8.5.4. B4: move to `app/` with kebab-case routes. P6, P7.
- [ ] Close RIN-307 (Apollo → Query discussion): the CMS already uses Query and graphql-request.
      Related: Enila (P-RIN-3).

#### accounts-and-treasury/web-accounts-and-treasury

**Today.** RR 8.5.0 SPA, Mantine 9, Query. pnpm 10.29, TS 7, Oxlint 1.89, Oxfmt 0.74. 40 tests, 3 e2e.
Keys are done: 0 inline. 8 effects. It is the guide's reference for guards and session handling.

- [ ] Wait for RIN-391 (production deploy). Then P1 and P2.
- [ ] P3: T3 for case-file edit and image upload/crop.
- [ ] P4: react-router 8.5.4. P6, P7.
      Related: Accounts & Treasury Web (P-RIN-21).

#### vanglaini/cms-vanglaini-v3

**Today.** TanStack Router 1.170.33 SPA, Mantine 9, Query. pnpm 10.29, TS 7, Oxlint 1.82, Oxfmt 0.67.
94 tests, 5 e2e, coverage. 1 inline key. 5 effects. Audit: **1 critical / 8 high** (seroval, ws).
Uses `src/` with `#/*`.

- [ ] P1, P2.
- [ ] P4: TanStack Router 1.171+ (check that it clears seroval), then `pnpm audit --prod`. B4:
      `src/` → `app/` and `#/*` → `~/*`.
- [ ] P5: the 1 inline key. P7.
      Related: cms-vanglaini (P-RIN-14).

#### aizawl-club/website-aizawl-club

**Today.** Astro 7.4, static on Cloudflare. pnpm 10.29, Node 24.12, TS 6.0.3 (TS 7 waits on
`@astrojs/check`, RIN-355), Oxlint 1.96 + tsgolint, Oxfmt 0.81. 4 tests. 5 effects in React islands.

- [ ] P1: pnpm 12 and Node 26, including the Node version in the Cloudflare build settings.
- [ ] P2: tsrs.
- [ ] P3: T4 smoke test against `astro preview`: every page renders and internal links resolve.
- [ ] RIN-355 when `@astrojs/check` supports TS 7. P6, P7.
      Related: website-aizawl-club (P-RIN-20).

#### qr-menu (apps/cms and apps/api)

**Today.** A pnpm workspace with a RR 8.5.0 + Mantine 9 CMS and a Hono + Drizzle API. pnpm 10.29,
TS 7, Oxlint 1.89, Oxfmt 0.74. **No git remote**, so the only copy is local. 3 CMS tests. 29 keys,
14 inline. 4 effects.

- [ ] P0: add a remote and push (your call on where).
- [ ] P1, P2.
- [ ] P3: T3 for item and category forms and QR generation. T4 for owner login → add item → menu
      shows it. API: Vitest with `app.request()` for auth and item routes.
- [ ] P4: react-router 8.5.4. P5: 14 inline keys. P6, P7.

### M2 Bookshelf family

cyma, cls-academy and bookshelf-v2 share all 109 of their `.tsx` paths with library-aics.
bookshelf-atc shares 111 of its 140 (it adds periodicals). That's one product in five copies.

#### aics/library-aics (reference)

**Today.** TanStack Router 1.170 SPA, Mantine 9, Apollo Client 4 (63 hooks). pnpm 10.11, Node 24.12,
TS 7, Oxlint 1.82 + tsgolint, Oxfmt 0.67. **0 tests.** 11 effects. `src/` with `@components` aliases.

- [ ] P1, P2.
- [ ] P3: T3 for member sign-in, OPAC search, and issue/return. T4 for librarian login → issue →
      return → fine.
- [ ] P4: TanStack Router 1.171. B4: `src/` → `app/` with `~/*`.
- [ ] P5: Apollo → Query + graphql-request, feature by feature. Replace cache writes with targeted
      invalidation. Keep thermal printing and barcode as they are.
- [ ] P6, P7.

#### atc/bookshelf-atc

**Today.** TanStack Router **1.82**, Mantine 9, Apollo 4 (86 hooks). npm, Node 24.12, TS 6, ESLint 10.
1 unit test, 1 e2e. 15 effects, 2 findings. **10 uncommitted files.** Active.

- [ ] P0: commit the uncommitted work.
- [ ] Rebuild on the aligned library-aics codebase, with periodicals behind a client flag. If you
      choose to keep the fork instead, run P1–P7 on it.
      Related: atc-library (P-RIN-8).

#### Consolidation decision: bookshelf-cyma, cls-library-web, web-bookshelf-v2

All three are dormant (last commits 2025-08 to 2025-11). They run Mantine 7, Apollo 3, npm, Node
20.11 and ESLint + Prettier, with 0 tests and 15 effects (5 findings) each.

- [ ] Decide per app: is it deployed?
- [ ] If yes: serve it from the aligned library-aics codebase with client config (theme, endpoint,
      feature flags). Retire the fork.
- [ ] If no: archive it.

### M3 Wave 2: active apps behind the starter

#### bumro/web-bumro

**Today.** RR 7.13 SSR, Base UI, Tailwind 4, Query, with a custom transport that reports upload
progress. pnpm 10.33, Node 24.12, TS 6 + tsgo preview, Vite 8.0, Oxlint 1.77 + tsgolint, Oxfmt 0.62.
45 tests, no e2e. 87 keys, 3 inline, 25 factories. 38 effects, **5 set-state-in-effect** (image
cropper, chat widget, stats route, share button, person route). The most active repo.

- [ ] P1. P2: Oxlint 1.97 + tsrs (expect new findings), Oxfmt 0.82.
- [ ] P3: T3 for the admin create-movie form, chat thread and rent dialog. T4 for sign-in → rent
      (fake Razorpay) → watch, and admin upload.
- [ ] P4: TS 7 (drop tsgo), RR 7.13 → latest 7 with future flags → 8.5.4, Vite 8.4, React 19.3.
- [ ] P5: keep the upload-progress transport (port it per the guide's "Transport extensions"),
      and move the 3 inline keys.
- [ ] P6: fix the 5 findings, then review the rest. P7.
      Related: web-bumro (P-RIN-12).

#### bumro/tv-web-bumro

**Today.** React 19, no router. pnpm 10.33, Node 24.12, TS 6 + tsgo, Vite 8.0, Oxlint 1.77, Oxfmt 0.62.
12 tests. 12 effects (remote-key handlers and player). **19 commits behind origin.**

- [ ] P0: pull. Then P1 and P2.
- [ ] P3: T3 for the pairing QR flow. T4 for pairing → playback start.
- [ ] P4: TS 7. P6, P7.

#### bumro/desktop-bumro

**Today.** Electron with electron-vite, RR 7.13, Base UI, Query. pnpm with no `packageManager` field
and no Node pin. TS 5.9, ESLint 9 + Prettier, Vitest 4.1. 47 tests. 0 inline keys, 14 factories. 33
effects.

- [ ] P1: pin pnpm 12 and Node 26 for tooling (Electron ships its own runtime). Check that
      `electron-builder install-app-deps` still rebuilds native deps.
- [ ] P2: ESLint/Prettier → Oxc, Vitest 5.
- [ ] P3: T4 with Playwright's Electron launcher: launch → home → movie → watch.
- [ ] P4: TS 7 (check electron-vite), RR 8. P6, P7.
      Related: desktop-bumro (P-RIN-11).

#### bumro/tv-bumro (tooling only)

**Today.** SolidJS + SolidTV, Vite 6.4. npm, TS 5.9, ESLint + Prettier, Vitest 3.2. 5 tests. **22
uncommitted files**, and no upstream tracking. The React rules (B5, B6) don't apply.

- [ ] P0: commit the work and set the upstream.
- [ ] P1. P2: Oxlint (typescript, unicorn, oxc) + Oxfmt, hooks, Vitest 5.
- [ ] P4: TS 7 (check vite-plugin-solid), Vite 8.
- [ ] P3: T2 for focus and key navigation and the DRM config. T4: a keyboard-navigation smoke test.
      Related: tv-bumro (P-RIN-9).

#### synod-v2/website-synod

**Today.** RR 8.3.0 SSR, Radix shadcn, Tailwind 4, Query. pnpm 10.11, engines >=22.22. TS 7 through the
side-by-side alias. Oxlint 1.75 + tsgolint, Oxfmt 0.60. **0 tests.** 35 keys, 34 inline. 7 effects.

- [ ] P1, P2.
- [ ] P3: T3 for add document and categories. T4 for admin login → add document → public category
      shows it → document view.
- [ ] P4: plain `typescript@^7` (drop the alias unless a tool still needs it), react-router 8.5.4.
- [ ] P5: 34 inline keys. P6, P7.

#### vanglaini/web-vanglaini

**Today.** RR 7.13 SSR, Radix shadcn, Tailwind 4, Query. npm, Node 24.12, TS 5.9, ESLint 9 + Prettier,
Vite 7.3. **0 tests.** 7 inline keys. 30 effects, **5 set-state + 2 exhaustive-deps**. `dev`
has no upstream.

- [ ] P0: set the upstream.
- [ ] P1: npm → pnpm, Node 26, including the server.
- [ ] P2.
- [ ] P3: T3 for OTP login, subscription purchase and the article page. T4 for OTP login → subscribe
      → payment success → paywalled article readable. Sitemap routes return XML.
- [ ] P4: TS 7, Vite 8, RR 8. P5. P6: 7 findings, plus review. P7.

#### cyma/website-cyma

**Today.** RR 7.9.4 SSR, Radix, Tailwind 4, Query. **Both pnpm and npm lockfiles.** Node 24.15, TS 5.9,
ESLint 9, Vite 7.1. **0 tests. 107 inline keys** (no factories), the largest key job. 23 effects.

- [ ] P1: delete `package-lock.json`.
- [ ] P2.
- [ ] P3: T3 for the CMS page and section editors. T4 for admin login → edit section → public page
      shows it.
- [ ] P4: TS 7, Vite 8, RR 8. P5: 107 keys, one feature at a time. P6, P7.

#### adventist/web-adventist

**Today.** RR 7.9.4, Radix shadcn, Tailwind 4, Query. pnpm 10.20, **Node 22.20**, TS 5.9, ESLint 9.
**0 tests.** 42 keys, 3 inline, 8 factories. 5 effects, 1 finding. 1 unpushed commit.

- [ ] P0: push. Then P1 and P2.
- [ ] P3: T3 for add item, add sale (invoice numbering) and indent. T4 for login → stock in → sale →
      low-stock list.
- [ ] P4: TS 7, Vite 8, RR 8. P5, P6, P7.

#### chico-coaching-center/web-chico

**Today.** RR 7.9.4, Radix shadcn, Query, TipTap and KaTeX. pnpm 10.28, TS 5.9, ESLint 9. MSW is
installed, but there are **0 tests**. 26 keys, 3 inline. 10 effects, 2 findings. 1 unpushed commit.

- [ ] P0: push. Then P1 and P2.
- [ ] P3: T3 for the teacher test editor (TipTap + KaTeX render). T4 for student login → take test →
      results.
- [ ] P4: TS 7, Vite 8, RR 8. P5. P6: 2 findings. P7.

#### leitlangpui/website-leitlangpui

**Today.** RR 7.9.4, Radix, Query. **`packageManager` says pnpm 10.11, but the lockfile is npm's.** Node
22.17, TS 5.9, ESLint 9. 0 tests. 14 inline keys. 11 effects. A seasonal festival site.

- [ ] P1: pnpm 12 with a fresh `pnpm-lock.yaml`. Then P2.
- [ ] P3: T3 for the section editor. T4 for public pages and the admin edit.
- [ ] P4: TS 7, Vite 8, RR 8. P5, P6, P7.

#### aizawl-garbo/website-aizawl-garbo

**Today.** RR 7.6.3, Radix, Query, Razorpay. **pnpm and npm lockfiles.** Node 22.11, TS 5.8, ESLint 9,
Vite 7.0. 0 tests. 46 inline keys. 3 effects, 1 finding. 3 uncommitted files.

- [ ] P0: commit the work. Then P1 and P2.
- [ ] P3: T3 for the customer, subscription-request and collection-schedule forms. T4 for
      `process-payment/$hash` → payment success and failure, and admin login → add customer.
- [ ] P4: TS 7, Vite 8, RR 8. P5: 46 keys. P6, P7.
      Related: Aizawl Garbo (P-RIN-1).

#### gofutsal/website-gofutsal

**Today.** RR 7.1.3, Radix, Query, Razorpay. npm, Node 22.11, TS 5.7, **Vite 5.4**, ESLint 9. 0 tests.
25 inline keys. 10 effects, **5 findings**.

- [ ] P1, P2.
- [ ] P3: T3 for the booking form. T4 for book slot → pay (fake) → success and failure, owner signup,
      and superadmin advance payouts.
- [ ] P4: Vite 5 → 8 (read each major's notes), RR 7.1 → latest 7 → 8, TS 7. P5. P6: 5 findings. P7.

#### spiknik/website-spiknik

**Today.** RR 7.14.1, Radix, Query. pnpm with no `packageManager` field. TS 6, ESLint 10, Vite 8.0.
0 tests. 31 keys, 29 inline. 4 effects, 1 finding. Low activity.

- [ ] P1 (add `packageManager`), P2.
- [ ] P3: T3 for timing-and-rates and create facility. T4 for superadmin create facility → admin
      login → set rates.
- [ ] P4: TS 7, RR 8. P5. P6, P7.

#### aics/cms-aics

**Today.** React 19 SPA with react-router-dom 6.30, Mantine 9, Apollo 4 (75 hooks). npm, TS 6, ESLint
10 + Prettier, Vite 8.0. 0 tests. **56 effects, 5 findings.** **58 modified and 8 untracked files are
uncommitted** on branch `update`. The last commit is from 2023. The remote is `thangmam/AICS.CMS`.

- [ ] P0 first: commit the upgrade work to a branch and push it. Decide whether the repo moves to
      `arsi-consultancy`.
- [ ] Choose a router: TanStack Router + Mantine is the starter's CMS path.
- [ ] Then P1–P7, with Apollo → Query in P5. P6 is a large effects job.

#### aics/web-aics

**Today.** Astro 6.1 SSR + React 19, Tailwind 4, Apollo 4 (3 hooks). npm, TS 5.9, Prettier and no
linter. 0 tests. 2 uncommitted files. The remote is under `allevia-care`.

- [ ] P0: commit the work. Decide on the remote.
- [ ] Follow the aizawl-club path: pnpm 12, Node 26, Oxc, Astro 7, Apollo → starter transport. Keep
      TS 6 until RIN-355 is resolved.
- [ ] P3: T4 page smoke tests.
      Related: Aics Web (P-RIN-5).

#### bn-college-v2

**Today.** Astro 4.15 + React 18, Tailwind 3, Radix. npm, no Node pin, TS 5.5, ESLint 8 + Prettier. 0
tests. Last commit 2026-08.

- [ ] Follow the aizawl-club path: pnpm 12 and Node 26, Oxc, Astro 4 → 5 → 6 → 7, React 19,
      Tailwind 4.
- [ ] T4 page and link smoke tests.

#### zsl-kot (Windows copy)

**Today.** A Node server (TS 5.8, Vitest 3.2, SQLite) and a React 19 frontend (Vite 8.1, TS 6.0,
Oxlint 1.71, Vitest 4.1, Query 5). pnpm 10.11. Work from `/mnt/c/Users/p4rin/Projects/zsl-kot`.
The ~180 "modified" files there are only CRLF line endings.

- [ ] P1 on the Windows machine: pnpm 12 and Node 26. Check the printer native deps.
- [ ] P2: Oxlint 1.97 + tsrs, Oxfmt, Vitest 5 in both packages.
- [ ] P3: T3 for KOT order → print, with the printer stubbed.
- [ ] P4: TS 7 in both packages. P5–P7.
      Related: zsl-kitchen (P-RIN-10).

### M4 Wave 3: dormant apps (keep if live, then align when next touched)

Each one starts with the same question: is it deployed and used? If not, archive it.

- **medlab/website-medlab.** RR 7.5.3, Radix, Query. pnpm with no field, Node 22.11, TS 5.8, ESLint 9,
  Vite 6.3. 0 tests. 33 keys, 31 inline. 7 effects, 3 findings. If kept: P0–P7. T4: create a
  report from a template → PDF, and the patient list.
- **allevia-care/website-allevia-care.** RR 7.1.3, Tailwind 3, Radix, Conform, Query. npm, Node
  22.11, TS 5.7, Vite 5.4, ESLint + Prettier. 0 tests. 11 inline keys. 6 effects, 3 findings.
  **4 commits unpushed.** Push first. If kept: P0–P7, plus Tailwind 3 → 4 and Conform → React Hook
  Form + Zod (the starter's shadcn forms). T4: book an appointment → pay → success.
- **hunruat/website-hunruat.** Remix 2.11 + React 18, Tailwind 3, Radix, Query, React Hook Form. npm,
  TS 5.1, Vite 5.1, ESLint 8 + Prettier. 0 tests. 27 inline keys. 8 effects. If kept: Remix v2 →
  React Router 7 (the official path), then 8, then P0–P7. T4: book an appointment.
- **maipawl/website-maipawl.** RR 7.0.2 SPA, React 18, Tailwind 3, Query. npm, TS 5.6. 39 files, 0
  tests. If kept: P0–P7 (small).
- **opd/website-opd.** Remix 2.9, 5 source files. If kept, rebuild it from the starter (basic SPA).
  That's cheaper than migrating.
- **puc/web-puc.** TanStack Router 1.77, Mantine 7, Query. npm, TS 5.6, Vite 5.4. It is also wrapped
  in Tauri. If kept: P0–P7 with Mantine 7 → 9.
- **power-and-electricity/website-pne.** TanStack Router 1.87, Mantine 7. **No remote, and 22
  uncommitted WIP files.** Push it to a remote or archive it. If kept: P0–P7.
- **arsi/website-arsi.** Astro 4.2, React 18, Node 18, 8 files. If it's still deployed: follow the
  aizawl-club path (Astro 7 static on Cloudflare).
- **gccourier/website-gccourier.** Next 13.5 pages router, TS 4.9, Query 4, REST. 651 files, 109
  effects, 30 findings. The remote is `thangmam`. It sits outside the starter family. Maintenance
  only: pnpm, Node 26, Oxc and security patches. TS 7 waits on a Next upgrade, because Next 13's
  type check needs the TS API.

### Decision: archive candidates

- **synod-v1** (Nuxt 2, last commit 2021): synod-v2 replaces it. Archive it.
- **hunruat/website-hunruat-v-svelte** (2024): the Remix app replaces it. Archive it.
- **vanglaini/cms-vanglaini** (Vue 2, Node 16): archive it once cms-vanglaini-v3 is live.
- **ringuralte** (Next 12, 2021): archive it. A portfolio site for the job hunt would be a fresh,
  hand-written project.
- **bumro/lightning-bumro**: it has no commits and no remote, just 19 untracked files. Commit and push
  it, or delete it.
- **go-picnic**: an empty folder. Delete it.

"Archive" means: confirm nothing is deployed from it, push every branch, archive the GitHub repo,
then move the local folder to `~/Projects/.archive/`. Never delete a folder with unpushed work.
