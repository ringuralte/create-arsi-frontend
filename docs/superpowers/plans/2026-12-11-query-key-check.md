# S3 Query-Key Convention and Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generated apps fail `pnpm lint` (and so CI) when a query key is typed inline instead of
coming from a feature's key factory.

**Architecture:** The base `.oxlintrc.json` loads two JS plugins through Oxlint `jsPlugins`:
`@tanstack/eslint-plugin-query` (`exhaustive-deps`, `prefer-query-options`) and a local
`lint/query-keys.js` with one rule, `query-keys/no-inline-query-key`, that rejects an array literal
as `queryKey` outside `*-queries.ts` / `*-keys.ts`. Lint already runs in the generated CI, in
lint-staged and in the agent hook, so no new script or CI step is needed. The rule and the
convention are written into the base `AGENTS.md` and the upgrade guide.

**Tech Stack:** Oxlint 1.97.0 `jsPlugins` (alpha), `@tanstack/eslint-plugin-query` 5.108.7,
Vitest, execa.

**Spec:** Linear RIN-410 and S3/B5/P5 in `docs/superpowers/plans/2026-12-11-portfolio-alignment.md`.

## Spike results (2026-12-11, before this plan)

Checked in a scratch project with oxlint 1.97.0, `@tanstack/eslint-plugin-query` 5.108.7 and
TypeScript 7.0.2:

- The plugin loads as `"jsPlugins": ["@tanstack/eslint-plugin-query"]`; its rules are named
  `@tanstack/query/<rule>`. `exhaustive-deps` reports a missing key dependency; `prefer-query-options`
  reports `useQuery({ queryKey: [...] })` and `invalidateQueries({ queryKey: [...] })` with a literal.
- Key factory calls pass: `invalidateQueries({ queryKey: xKeys.details() })`, `xKeys.all`,
  `xDetailOptions(id).queryKey`, `setQueryData(xKeys.detail(id), ...)`. Lint run: under 1 s.
- The plugin does **not** catch `queryOptions({ queryKey: ['x'], ... })` in a component. The local
  rule does (tested with `context.filename` and a `Property` visitor).
- Install: `@typescript-eslint/*` 8.75 declares peer `typescript >=4.8.4 <6.1.0`. pnpm prints an
  unmet-peer warning; npm installs without error. Both install `eslint` (a required peer of the
  plugin). Nothing runs ESLint; it is install weight only.

The spike passed, so the issue's fallback (`lint:query-keys` grep script) is not built. The local
rule covers what the grep would have checked.

## Global Constraints

- Oxlint stays `^1.97.0`; `@tanstack/eslint-plugin-query` is `^5.108.7`, the same as `@tanstack/react-query`.
- Key factory shape (B5): `all`, `lists()`, `list(filters)`, `details()`, `detail(id)`, plus
  `queryOptions` builders, exported from `<feature>-queries.ts`.
- Allowed file names for inline key arrays: `*-queries.ts`, `*-keys.ts` (same as P5's grep).
- No `// oxlint-disable` in templates. Generated apps keep `pnpm lint` as the only lint command.
- Base owns `.oxlintrc.json`, `AGENTS.md` and the new `lint/` folder; routing and UI layers must not
  add query keys outside the allowed files.
- No release: S3 ships with the next patch release, like S2.

## Review Focus

1. **Plugin path resolution in the starter's own test.** `jsPlugins` resolve relative to the config
   file; the S2 test writes its config to `os.tmpdir()`. Task 1 rewrites the entries to absolute
   paths and its tests prove both plugins actually ran (an expected error appears), not just that
   lint exited 0.
2. **Test files.** `*.test.ts(x)` may build keys inline for setup. Decision: they follow the same
   rule (the template's tests already use factories). If Task 3's matrix shows otherwise, add
   `**/*.test.{ts,tsx}` to an override that turns the local rule off, and note it in AGENTS.md.
3. **`.tsx` queries files.** The allowed pattern is `.ts` only, matching P5. A `-queries.tsx` file
   fails; Task 1 has a fixture for it so the behavior is pinned, not accidental.
4. **Lint of the plugin file itself.** The generated app runs `oxlint` over the whole project,
   including `lint/query-keys.js`, and Oxfmt formats it. Task 3's matrix covers this.
5. **Type-aware lint plus JS plugins.** Generated apps lint with `typeAware: true` (tsrs). The spike
   ran without it; Task 3's matrix is the proof they work together.

---

### Task 1: The lint rules, proved by fixtures

**Files:**

- Create: `templates/base/lint/query-keys.js` (the local plugin)
- Modify: `templates/base/.oxlintrc.json`, `templates/base/package.json` (devDependency)
- Modify: `package.json` (root devDependency `@tanstack/eslint-plugin-query`, for the test)
- Create: `tests/lint-fixture.js` (shared helper, moved out of `tests/effect-rules.test.js`)
- Modify: `tests/effect-rules.test.js` (use the helper)
- Create: `tests/query-key-rules.test.js`, fixtures in `tests/fixtures/query-keys/`

**Interfaces:**

- Produces: `lintFixture(relativePath: string): Promise<Diagnostic[]>` in `tests/lint-fixture.js`.
  It loads `templates/base/.oxlintrc.json`, sets `typeAware: false`, rewrites each `jsPlugins`
  entry to an absolute path (`./lint/query-keys.js` → `templates/base/lint/query-keys.js`; a
  package name → `fileURLToPath(import.meta.resolve(name))`), writes the config to a temp dir that
  is removed in `afterAll`, and returns oxlint's JSON `diagnostics`.
- Produces: rule ids `query-keys(no-inline-query-key)`, `@tanstack/query(exhaustive-deps)`,
  `@tanstack/query(prefer-query-options)` (codes as oxlint prints them in JSON; confirm in Step 2).

- [ ] **Step 1: Fixtures and failing tests.** Fixtures (each a few lines of TSX/TS):
  - `inline-use-query.tsx`: `useQuery({ queryKey: ['thing', id], queryFn })` → expects both
    `prefer-query-options` and `no-inline-query-key` errors.
  - `inline-options.tsx`: `queryOptions({ queryKey: ['thing'], queryFn: () => get(id) })` → expects
    `no-inline-query-key` and `exhaustive-deps` errors.
  - `inline-invalidate.tsx`: `invalidateQueries({ queryKey: ['thing'] })` → expects `no-inline-query-key`.
  - `thing-queries.ts`: a B5 factory (`all`, `lists`, `list`, `details`, `detail`) and a
    `thingDetailOptions(id)` builder → expects `[]`.
  - `factory-use.tsx`: `useQuery(thingDetailOptions(id))`, `invalidateQueries({ queryKey:
    thingKeys.lists() })` → expects `[]`.
  - `thing-queries.tsx`: same as the `.ts` factory → expects a `no-inline-query-key` error (Review Focus 3).

  Assertions use `toContainEqual(expect.objectContaining({ code, severity: 'error' }))` as the S2
  test does, and `toEqual([])` for the clean fixtures.

- [ ] **Step 2:** `pnpm test tests/query-key-rules.test.js` fails (no plugin configured yet). Note
      the exact `code` strings oxlint prints and fix the assertions if they differ.
- [ ] **Step 3:** Add `@tanstack/eslint-plugin-query@^5.108.7` to the root and base devDependencies
      (`pnpm add -D` at the root; edit the base `package.json` by hand, keeping its order). Write
      `templates/base/lint/query-keys.js` (ESM default export `{ meta: { name: 'query-keys' }, rules }`,
      one rule; message: `Build query keys with a key factory in a *-queries.ts file.`). In
      `templates/base/.oxlintrc.json` add
      `"jsPlugins": ["@tanstack/eslint-plugin-query", "./lint/query-keys.js"]` and set the three rules
      to `"error"`. Move `lintFixture` into `tests/lint-fixture.js` and use it from both tests.
- [ ] **Step 4:** `pnpm test` passes (both lint-rule test files and the rest). `pnpm lint` and
      `pnpm format:check` pass.
- [ ] **Step 5: Commit** `feat(lint): reject inline query keys in generated apps (RIN-410)`.

### Task 2: Template code and the written convention

**Files:**

- Rename: `templates/base/app/lib/viewer-query.ts` → `viewer-queries.ts`, and its test to
  `viewer-queries.test.tsx`; add `viewerKeys = { all: ['viewer'] as const }` and use it in
  `viewerQueryOptions()`. Update the import in the test and the paths in `templates/base/README.md:36`.
- Modify: `templates/base/AGENTS.md` (`## Data and errors`)
- Modify: `docs/upgrade-guide.md` (section 2 line on `viewerQueryOptions()`; new `### Adopt query-key factories` in section 6, before `### Audit effects`; section 3 points to it like it points to Audit effects)
- Modify: `docs/stack.md` (Lint/format row: add the plugin and version; one line that JS plugins are alpha)

**Interfaces:** consumes Task 1's rule id and allowed file names.

- [ ] **Step 1: Rename and refactor the viewer query.** `pnpm verify:templates --routing
  tanstack-router --ui mantine --output $S/t1` passes (lint includes the new rules).
- [ ] **Step 2: AGENTS.md.** Replace the line at `templates/base/AGENTS.md:67` with a short block:
      every feature exports a key factory (`all`, `lists()`, `list(filters)`, `details()`,
      `detail(id)`) and `queryOptions` builders from `<feature>-queries.ts`; components call
      `useQuery(xOptions(...))`; mutations invalidate factory keys (`xKeys.lists()`, `xKeys.detail(id)`);
      keys include every API filter; lint rejects array keys elsewhere (`query-keys/no-inline-query-key`,
      `@tanstack/query/*`). Point to `app/features/projects/project-queries.ts` as the example.
- [ ] **Step 3: Upgrade guide.** `### Adopt query-key factories`, in this order: (1) list inline
      keys with P5's grep (`grep -rnE "queryKey:\s*\[" app --include='*.ts' --include='*.tsx' | grep -vE -- '-(queries|keys)\.ts:'`, `src` if the app hasn't moved);
      (2) per feature, write the factory and `queryOptions` builders, then replace call sites and
      invalidations; (3) copy `lint/query-keys.js`, add the devDependency and the `jsPlugins` lines;
      (4) expect pnpm's unmet-peer warning for `typescript` from `@typescript-eslint/*` and an `eslint`
      install that nothing runs; (5) `pnpm lint` passes with no rule disabled. Section 2's
      `viewerQueryOptions()` mention points to the new file name.
- [ ] **Step 4:** `pnpm test`, `pnpm lint`, `pnpm format:check` pass;
      `grep -rn "viewer-query\b\|viewer-query'" templates docs README.md` finds nothing outside
      `docs/superpowers/`.
- [ ] **Step 5: Commit** `docs(agents): add the query-key convention (RIN-410)` (the rename can be
      its own `refactor(template): ...` commit if it reads better).

### Task 3: Full gate and bookkeeping

- [ ] **Step 1:** `pnpm lint && pnpm format:check && pnpm test && pnpm test:types` pass.
- [ ] **Step 2:** `pnpm verify:templates --output $S/matrix` prints 18 `PASS` lines. On a failure,
      read `$S/matrix/<app>.log`; for a test-file hit apply Review Focus 2.
- [ ] **Step 3: CI proof.** In one generated app (`$S/matrix/<any>`), add an inline
      `useQuery({ queryKey: ['x'], queryFn })` to a component and confirm `pnpm run lint` (the CI
      step) exits non-zero with `no-inline-query-key`. Revert it.
- [ ] **Step 4: npm check.** `verify:package` only uses pnpm, so scaffold one app with
      `node bin/cli.js --package-manager npm` (answer the other prompts with defaults, or pass their
      flags) into `$S/npm-app`, and confirm `npm install` and `npm run lint` succeed.
- [ ] **Step 5:** Tick S3 in `docs/superpowers/plans/2026-12-11-portfolio-alignment.md`. Commit
      `docs(plan): record S3 (RIN-410)`.
- [ ] **Step 6:** Linear: comment on RIN-410 with the branch, last commit and matrix result; tick
      its checklist (the fallback step is marked not needed, with the reason). Ask the user before
      merging to `master` and before any push. After the merge: move RIN-410 to Done, delete `$S`.

`$S` is a scratch folder outside the repo, e.g. `~/arsi-verify` as in S2.
