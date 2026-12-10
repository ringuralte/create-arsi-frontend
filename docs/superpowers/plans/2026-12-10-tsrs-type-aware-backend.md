# Switch type-aware linting from tsgolint to tsrs: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `oxlint-tsgolint` with `tsrs` as Oxlint's type-aware backend, first in the starter template, then in every `~/Projects` app that uses Oxlint.

**Architecture:** Oxlint (1.92.0 and later) uses `tsrs` automatically when it is installed: you keep `options.typeAware: true` and make no other config change. So the migration only touches dependencies: remove `oxlint-tsgolint`, add `tsrs`, and raise `oxlint` to 1.92.0 or later where it is older. The starter changes first, as the reference. Apps move one per commit, following the starter's upgrade guide.

**Tech Stack:** oxlint ≥1.92.0 (current 1.97.0), tsrs 7.1.0-rc.2 (Rust port of TypeScript 7.1), pnpm 12.

**Spec:** No separate spec. The research findings below are the spec.

## Research findings (2026-12-10)

- **What tsrs is:** a Rust port of the TypeScript 7 checker by the oxc team. It ships a `tsrs-lint` binary that replaces tsgolint as Oxlint's backend. It implements all 61 rules that tsgolint v7.0.2007 has, with the same options, diagnostics and fixes. ([docs](https://oxc.rs/docs/guide/usage/linter/type-aware), [blog](https://oxc.rs/blog/2026-11-17-faster-type-aware-linting-with-tsrs), [repo](https://github.com/oxc-project/tsrs))
- **Vendor claims:** up to 5× faster and about 70% less memory than tsgolint 7.0.2007. With type checking in the same run, up to 7× faster.
- **Measured on rosewood** (oxlint 1.96.0, small app, mean of warm runs): tsgolint 0.50 s / 325 MB peak; tsrs 0.31 s / 287 MB peak. That is about 37% faster and 12% less memory. Lint output was identical (clean). A planted floating promise was caught under tsrs.
- **Maturity:** tsrs is at `7.1.0-rc.2` (2026-12-08). Its first release was in Oct 2026, and its stated goal is a stable release with 100% TS 7.1 conformance. tsgolint 7.0.x is the stable backend and is **not deprecated**. The docs present both as supported.
- **Requirements:**
  - Oxlint **≥1.92.0** finds `tsrs-lint` automatically. Older Oxlint, with tsgolint removed, has no backend.
  - tsrs **≥0.23.0** (any 7.1.x qualifies).
  - The tsrs package has no install scripts, so it needs no `allowBuilds` / `onlyBuiltDependencies` entry. Prebuilt binaries cover linux x64/arm64 (gnu and musl), darwin and win32.
  - No tsconfig changes beyond what tsgolint already needs (TS 7, no `baseUrl`). None of the apps uses `baseUrl`.
- **Release delay:** under pnpm 12's minimumReleaseAge, a tsrs version published less than a day ago is rejected. rc.2 is old enough.

## Global Constraints

- tsrs version range: `^7.1.0-rc.2`.
- oxlint range: at least `^1.92.0`. Use the current `^1.97.0` when bumping.
- Do not change `.oxlintrc.json` `options` (keep `typeAware: true`). Do not add backend flags.
- One commit per project. Commit message: `chore(lint): switch type-aware backend from tsgolint to tsrs`.
- Don't push dev/production branches unless the user says so (same rule as the pnpm 12 rollout).
- Rollback is `pnpm remove tsrs && pnpm add -D oxlint-tsgolint@^7.0.2009`, with no config change.

## Review Focus

1. **A pre-1.92 oxlint left in an app.** `pnpm lint` must still report type-aware rules. Check with the planted-violation step in Task 2.
2. **Both backends installed.** If `oxlint-tsgolint` is left in, you can't tell which backend ran. Task 2 checks that `node_modules/.bin/tsgolint` is gone.
3. **New correctness-rule hits from the Oxlint bump** (1.75–1.90 → 1.97). Fix them in the same commit, or record them. Never disable a rule globally just to pass.
4. **lint-staged / husky in a fresh clone.** `pnpm install --frozen-lockfile` must succeed with the new lock (pnpm 12 release-age check).
5. **CI images on musl/alpine.** `@tsrs/linux-x64-musl` exists, but check the first CI run.

---

### Task 1: Starter template and docs

**Files:**

- Modify: `templates/base/package.json` (devDependencies: drop `oxlint-tsgolint`, add `"tsrs": "^7.1.0-rc.2"`, set `oxlint` to `^1.97.0`)
- Modify: `package.json` (root `oxlint` to `^1.97.0` to match the template)
- Modify: `tests/scaffold.test.js` (generated-applications test)
- Modify: `docs/upgrade-guide.md` (§3 install line, plus a new subsection)
- Modify: `docs/stack.md:24`, `AGENTS.md:15`
- Leave `.agents/skills/migrate-oxlint/SKILL.md` alone. It is a vendored upstream skill.

- [ ] **Step 1: Write the failing test.** In the `composes ${routing} with ${ui}` test, after `expect(packages.oxlint).toBeDefined()`, add:
  ```js
  expect(packages.tsrs).toBeDefined()
  expect(packages['oxlint-tsgolint']).toBeUndefined()
  ```
- [ ] **Step 2:** Run `pnpm test tests/scaffold.test.js`. Expected: FAIL on `packages.tsrs`.
- [ ] **Step 3:** Edit `templates/base/package.json` and the root `package.json` as listed above, then run `pnpm install`.
- [ ] **Step 4:** Run `pnpm test`, then `pnpm verify:templates`. Expected: all pass, with lint clean in all 18 generated combinations. That proves tsrs installs and runs in fresh apps.
- [ ] **Step 5: Update the docs.** In `upgrade-guide.md` §3, change the install line to "Install `oxlint` (≥1.92.0) and `tsrs` for type-aware linting". Add a `### Move from tsgolint to tsrs` subsection after `### Move from pnpm 10 to pnpm 12`. It should contain the Task 2 procedure (steps 1–6), the rollback command, and the note that tsrs is an RC. In `stack.md:24`, replace `tsgolint 7.0.2009` with `tsrs 7.1.0-rc.2`. In `AGENTS.md:15`, replace "type-aware tsgolint" with "type-aware tsrs".
- [ ] **Step 6: Commit.** Use `chore(lint): switch type-aware backend from tsgolint to tsrs`. Releasing as 3.0.2 or folding into 3.1 is the user's call. npm publish is still blocked on `npm login`.

### Task 2: Per-project migration procedure (repeat for each app in the table)

**Interfaces:** Consumes the upgrade-guide subsection from Task 1.

- [ ] **Step 1:** On a `chore/tsrs` branch, run `pnpm lint > /tmp/before.txt; echo $?` to record the baseline.
- [ ] **Step 2:** Run `pnpm remove oxlint-tsgolint && pnpm add -D tsrs@^7.1.0-rc.2 oxlint@^1.97.0`, then `pnpm pkg set devDependencies.tsrs='^7.1.0-rc.2' && pnpm install` (pnpm saves prereleases as exact pins). Expected: install succeeds and package.json has `"tsrs": "^7.1.0-rc.2"`. If you get `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`, wait a day or use the pinned rc.2.
- [ ] **Step 3:** Run `ls node_modules/.bin | grep -E 'tsrs|tsgolint'`. Expected: `tsrs` and `tsrs-lint` only.
- [ ] **Step 4: Planted-violation check.**
  ```bash
  printf 'async function f(){return 1}\nexport function g(){ f() }\n' > app/__tsrs_check.ts
  pnpm exec oxlint --type-aware -A all -D typescript/no-floating-promises app/__tsrs_check.ts
  rm app/__tsrs_check.ts
  ```
  Expected: one `typescript(no-floating-promises)` error, exit 1.
- [ ] **Step 5:** Run `pnpm lint`. Compare with `/tmp/before.txt`. Fix any new findings, which usually come from the Oxlint bump, or list them in the commit body.
- [ ] **Step 6:** Run the project's `typecheck` and `build` scripts. Expected: pass. Then commit `package.json` and `pnpm-lock.yaml`. If an `AGENTS.md` mentions tsgolint (`aics/library-aics`, `enila/cms-enila`), update it in the same commit.

### Projects to migrate

Old historical plans and specs that mention tsgolint stay as they are.

| Project                                         | oxlint now (lock)  | Needs oxlint bump | Notes                                               |
| ----------------------------------------------- | ------------------ | ----------------- | --------------------------------------------------- |
| rosewood/website-rosewood                       | 1.96.0             | no                | Already on pnpm 12. Benchmark source                |
| om-om-rentals/web-om-om                         | 1.97.0             | no                | Already on pnpm 12                                  |
| aizawl-club/website-aizawl-club                 | 1.96.0             | no                | `node_modules` has 1.93: reinstall                  |
| accounts-and-treasury/web-accounts-and-treasury | 1.95.0             | no                |                                                     |
| qr-menu                                         | 1.94.0             | no                |                                                     |
| enila/web-enila                                 | 1.90.0             | **yes**           |                                                     |
| enila/cms-enila                                 | 1.89.0             | **yes**           | AGENTS.md mention                                   |
| willowsfarm                                     | 1.89.0             | **yes**           |                                                     |
| church-of-god/web-cog                           | 1.88.0             | **yes**           |                                                     |
| roma/website-roma                               | 1.85.0             | **yes**           |                                                     |
| vanglaini/cms-vanglaini-v3                      | 1.83.0             | **yes**           | Uses `--deny-warnings`, so new warnings fail lint   |
| aics/library-aics                               | 1.82.0             | **yes**           | AGENTS.md mention                                   |
| triket/website-triket                           | 1.82.0 (exact pin) | **yes**           | Keep exact pins: `oxlint@1.97.0 tsrs@7.1.0-rc.2`    |
| synod-v2/website-synod                          | 1.80.0 (exact pin) | **yes**           | Keep exact pins. `node_modules` has 1.75: reinstall |
| bumro/tv-web-bumro                              | 1.80.0             | **yes**           |                                                     |
| bumro/web-bumro                                 | 1.77.0             | **yes**           |                                                     |
