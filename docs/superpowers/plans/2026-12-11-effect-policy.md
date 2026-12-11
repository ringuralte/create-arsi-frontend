# Effect Policy (S2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generated apps fail lint on derived state in effects and on missing effect dependencies,
and their `AGENTS.md` and the upgrade guide say when an effect is allowed.

**Architecture:** Two rule changes in `templates/base/.oxlintrc.json`, proved by a Vitest test that
runs the template's own lint config over three small fixtures. Then the written policy: an
"Effects" section in the base `AGENTS.md` and an "Audit effects" step in the upgrade guide. The
18-app matrix is the final gate. No release in this plan: the change ships with the next patch
release (see Decisions).

**Tech stack:** Oxlint 1.97.0 (`react` plugin), Vitest 5, execa, the generated-app matrix
(`scripts/verify-templates.js`).

**Spec:** Linear RIN-409, S2 and B6 in `docs/superpowers/plans/2026-12-11-portfolio-alignment.md`.

## Resuming in a fresh session

1. `cd ~/Projects/arsi-frontend-starter && git switch feat/effect-policy` (Task 0 creates it).
2. `git log --oneline master..` shows finished tasks. The checkboxes here, committed with each
   task, are the source of truth. Resume at the first unchecked step.
3. Read RIN-409 and its comments for anything decided after this plan was written.
4. `$S` means `~/arsi-verify` (not `/tmp`, a small RAM disk). Delete it when the plan is done.
5. Before ending a session, even mid-task: tick finished steps, commit finished tasks, and post a
   Linear comment on RIN-409 with the last commit, the next step and anything waiting on the user.

## Facts checked on 2026-12-11

- Oxlint 1.97.0 lists `react/no-deriving-state-in-effects` and `react/exhaustive-deps`. Its JSON
  output (`--format=json`) has a `diagnostics` array. Each entry has `code` (for example
  `react(no-deriving-state-in-effects)`, `react-hooks(exhaustive-deps)`), `filename` and
  `severity` (`error` or `warning`).
- Running all of `templates/` with both rules at `error` gives zero diagnostics. The three existing
  effects pass: `data-example.tsx` (URL page sync), and shadcn's `sidebar.tsx` and `calendar.tsx`.
  So no template code changes are expected. The matrix in Task 4 confirms this on real apps.

## Decisions for the user's review

- **Branch** `feat/effect-policy`, merged to `master` only with the user's OK. No push without it.
- **No release here.** S2 ships in the next patch release, together with the seven held-back
  version bumps (RIN-408 comment) and possibly S3 and S4. RIN-409 is Done when the matrix passes
  on merged `master`, which matches its "done when".

## Global Constraints

- Rule values exactly: `"react/no-deriving-state-in-effects": "error"`, `"react/exhaustive-deps": "error"`.
  `react/set-state-in-effect` stays on through the `correctness` category. Don't list it.
- The shadcn override (`app/components/ui/**`, `app/hooks/use-mobile.ts`) stays as it is. Add a
  rule to it only if the matrix fails on vendored code, and record why in the commit.
- No ESLint, no `eslint-plugin-react-hooks` through `jsPlugins`. Oxlint's native rules only.
- Plans and docs carry no durations or target dates.

## Review Focus

1. **Existing apps turning red at once.** An app that copies the new config gets every
   `exhaustive-deps` warning as an error. The guide's audit step must run lint and sort the hits
   before the config is copied. Task 3 puts the audit before the config change.
2. **"Fixing" exhaustive-deps by adding unstable deps.** Adding an object or inline function to the
   array re-runs the effect every render (re-subscribe loops, repeated requests). The guide must say
   to move the value inside the effect or make it stable, never to silence the rule. Task 3.
3. **Behavior that moves when an effect is removed.** Focus, scroll, payment scripts and players run
   at a different moment. The guide requires a component test around the behavior before the effect
   goes (P3 before P6). Task 3.
4. **A rule that fires on legitimate syncs.** A subscription with cleanup must stay clean, or people
   will learn to disable the rule. Task 1's `external-sync.tsx` fixture pins this.
5. **Vendored shadcn code.** If a later shadcn update adds an effect the new rules reject, the
   matrix fails on code the app doesn't own. Task 4's matrix covers today's files.

---

### Task 0: Branch

- [x] **Step 1:** `git switch -c feat/effect-policy master`. `git status` is clean.

### Task 1: Lint rules, proved by fixtures

**Files:**

- Create: `tests/fixtures/effects/derived-state.tsx`, `tests/fixtures/effects/missing-dependency.tsx`,
  `tests/fixtures/effects/external-sync.tsx`
- Create: `tests/effect-rules.test.js`
- Modify: `templates/base/.oxlintrc.json` (the `rules` block)
- Modify: `.oxlintrc.json` (root): add `"tests/fixtures/**"` to `ignorePatterns`

**Interfaces:**

- Produces: the fixture folder and `lintFixture(name)` inside the test file. Nothing outside it.

- [ ] **Step 1: Write the fixtures.** Each is one exported function component, no imports beyond `react`.
  - `derived-state.tsx`: `FullName({ first, last })` keeps `useState('')` and sets
    `` `${first} ${last}` `` in a `useEffect` with deps `[first, last]`.
  - `missing-dependency.tsx`: `DocumentTitle({ title })` sets `document.title = title` in a
    `useEffect` with deps `[]`.
  - `external-sync.tsx`: `useOnline()` subscribes to `window` `online`/`offline` events in a
    `useEffect` with deps `[]`, calls a `useState` setter only inside the listener, and removes both
    listeners in the cleanup. It returns the boolean.

- [ ] **Step 2: Write the failing test** `tests/effect-rules.test.js`.
      `lintFixture(name)` reads `templates/base/.oxlintrc.json`, deletes `$schema`, sets
      `options.typeAware` to `false` (no tsrs needed: these rules aren't type-aware), writes it to a
      `mkdtemp` folder, and runs `node_modules/.bin/oxlint -c <temp> --format=json
  tests/fixtures/effects/<name>` with execa (`reject: false`). It returns the parsed `diagnostics`.

  ```js
  it('rejects state derived in an effect', async () => {
    expect(await lintFixture('derived-state.tsx')).toContainEqual(
      expect.objectContaining({ code: 'react(no-deriving-state-in-effects)', severity: 'error' })
    )
  })
  it('rejects a missing effect dependency', async () => {
    expect(await lintFixture('missing-dependency.tsx')).toContainEqual(
      expect.objectContaining({ code: 'react-hooks(exhaustive-deps)', severity: 'error' })
    )
  })
  it('accepts an effect that syncs with the browser', async () => {
    expect(await lintFixture('external-sync.tsx')).toEqual([])
  })
  ```

- [ ] **Step 3:** `pnpm test tests/effect-rules.test.js`. Expected: the first two FAIL (rule off;
      `severity: 'warning'`), the third PASSES.

- [ ] **Step 4:** In `templates/base/.oxlintrc.json` set `react/exhaustive-deps` to `"error"` and add
      `react/no-deriving-state-in-effects` as `"error"`. Add `tests/fixtures/**` to the root `.oxlintrc.json`.

- [ ] **Step 5:** `pnpm test tests/effect-rules.test.js` → 3 PASS. `pnpm lint` and `pnpm format:check` pass.

- [ ] **Step 6: Commit** `feat(lint): reject derived state and missing deps in effects (RIN-409)`,
      with the plan's ticks.

### Task 2: Effects section in the base AGENTS.md

**Files:**

- Modify: `templates/base/AGENTS.md`: new `## Effects` section after `## Data and errors`
- Modify: `tests/scaffold.test.js:110-114`: add `expect(agents).toContain('## Effects')`

- [ ] **Step 1:** Add the assertion. `pnpm test tests/scaffold.test.js` FAILS on it.
- [ ] **Step 2:** Write the section. Copy, as bullets in the file's style:
  - An effect only syncs React with something outside it: a browser API, a subscription, a timer
    or a non-React widget. Clean up what it starts.
  - Compute derived values during render. Under the React Compiler, don't add `useMemo` for them.
  - Fetch with route loaders or TanStack Query, not in an effect.
  - Handle user actions in their event handlers, not in an effect that watches state.
  - Reset a component's state by changing its `key`.
  - Forms: `useWatch` to render values and `subscribe` for side effects (React Hook Form), or
    `form.watch` (Mantine Form). See Conventions.
  - Read external stores with `useSyncExternalStore`.
  - Lint enforces `react/set-state-in-effect`, `react/no-deriving-state-in-effects` and
    `react/exhaustive-deps` as errors. Fix the code; don't disable the rule. For a dependency that
    changes every render, move it inside the effect or make it stable.
- [ ] **Step 3:** `pnpm test tests/scaffold.test.js` passes. `pnpm format:check` passes.
- [ ] **Step 4: Commit** `docs(agents): add the effect policy (RIN-409)`, with the ticks.

### Task 3: "Audit effects" in the upgrade guide

**Files:**

- Modify: `docs/upgrade-guide.md`: new `### Audit effects` at the end of section 6
- Modify: `docs/stack.md`, only if `grep -n "exhaustive-deps\|set-state-in-effect" docs/stack.md`
  finds a rule list that now differs

- [ ] **Step 1:** Write the subsection, in this order:
  1. Before copying the new `.oxlintrc.json`, count and list what it will reject:
     `pnpm exec oxlint --react-plugin -A all -D react/set-state-in-effect -D react/no-deriving-state-in-effects -D react/exhaustive-deps app`
     (checked on Oxlint 1.97.0: without `--react-plugin` only some of the rules run).
  2. Sort each hit: derived value → compute in render; fetch → loader or Query; reacts to a user
     action → event handler; reset → `key`; form watching → `useWatch`/`subscribe`; external store →
     `useSyncExternalStore`; real external sync → keep, fix its dependencies.
  3. Before removing an effect that moves focus, scroll, a payment script or a media player, add a
     component test for that behavior (testing ladder T2, P3 before P6).
  4. Fix `exhaustive-deps` by moving the value into the effect or making it stable. Adding an
     unstable object or inline function re-runs the effect every render.
  5. Then copy the config. `pnpm lint` passes with no rule disabled.
- [ ] **Step 2:** Run the step-1 command in this repo against one generated app from Task 4 (or
      `$S/t2` scaffolded with `pnpm verify:templates --routing rr-graphql-rq --ui mantine --output $S/t2`)
      and confirm it runs and prints 0 problems.
- [ ] **Step 3:** `pnpm format:check` passes.
- [ ] **Step 4: Commit** `docs(upgrade): add the effect audit step (RIN-409)`, with the ticks.

### Task 4: Full gate and bookkeeping

- [ ] **Step 1:** `pnpm lint && pnpm format:check && pnpm test && pnpm test:types` all pass.
- [ ] **Step 2:** `pnpm verify:templates --output $S/matrix` prints 18 `PASS` lines
      (`grep -c PASS` on its output prints `18`). On a failure, read `$S/matrix/<app>.log`.
- [ ] **Step 3:** Tick S2 in `docs/superpowers/plans/2026-12-11-portfolio-alignment.md` and its B6
      line's "(after S2)" stays accurate. Commit `docs(plan): record S2 (RIN-409)`.
- [ ] **Step 4:** Linear: comment on RIN-409 with the branch, last commit and matrix result; tick its
      checklist. Ask the user before merging to `master` and before any push.
- [ ] **Step 5:** After the merge: move RIN-409 to Done, delete `$S`.
