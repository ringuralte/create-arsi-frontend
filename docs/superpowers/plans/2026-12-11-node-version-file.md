# RIN-412 Replace Volta with `.node-version` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generated apps and this repository pin Node with a `.node-version` file instead of
`package.json#volta`. CI reads the same file, and the CLI no longer offers Volta.

**Decision (user, 2026-12-11):** `.node-version`, not pnpm `devEngines.runtime`. Locally the user
moves from Volta to mise (installed with `curl -fsSL https://mise.run/zsh | sh`).

**Why:** Volta has been unmaintained since November 2025. `.node-version` is one plain file that
mise, fnm and `actions/setup-node` (`node-version-file`) all read, so local machines, CI and servers
use the same pin.

**Architecture:**

- `templates/base/.node-version` holds `26.15.0`, the same version as `engines.node`'s minimum and
  the old CI pin.
- The template `ci.yml` and `e2e.yml` use `node-version-file: .node-version` instead of
  `node-version: '26.15.0'`. The npm and Yarn rewrites in `bin/scaffold.js` don't touch that line,
  so they need no change.
- `bin/cli.js` drops the Volta prompt and `volta pin`. `--skip-volta` stays as an accepted no-op
  that prints a deprecation notice, so scripts that pass it keep working in 3.0.x (remove in 3.1).
- This repository gets its own `.node-version`, its root `ci.yml` reads it, and
  `package.json#volta` is removed.
- The upgrade guide gets "Move from Volta to `.node-version`" (per app, and per machine), and
  "Move from Node 24 to Node 26" points at it.

**Tech Stack:** mise (local), `actions/setup-node@v7` `node-version-file`, Node 26.15.0.

**Spec:** Linear RIN-412.

## Facts checked before planning (2026-12-11)

- mise reads `.node-version` only after
  `mise settings add idiomatic_version_file_enable_tools node`; idiomatic version files are off by
  default (mise docs, "Idiomatic version files"). The guide must say so.
- The starter's last GitHub run (48735120465, 2026-12-11) passed `corepack enable` and the Yarn
  scaffold check on Node 26, so Yarn CI needs no change here.
- Volta on this machine also manages global CLIs (`ccstatusline`, `codex`, `codex-auth`, `tsgo`,
  `ccr`, `auggie`, `ncu`, `astro-ls`, `tsc` 5.3, `note`) and 16 Node versions. Removing Volta first
  would remove them all; see Task 5.

## Global Constraints

- One version in four places must agree: `.node-version`, `engines.node`'s minimum (`>=26.15.0`),
  the root `.node-version`, and `docs/stack.md`. A test enforces the first two in generated apps.
- `.node-version` holds a full version (`26.15.0`), not `26` or `lts/*`, so every tool installs the
  same patch.
- No Volta references left outside the upgrade guide's migration section and these plan files.
- Patch release: no removed CLI flags in 3.0.x.

## Review Focus (decisions for the user)

1. **Fixed version, not the scaffolding machine's Node.** `volta pin` used the Node running the CLI.
   The plan writes the template's `26.15.0` instead, so every scaffold matches its `engines` and CI,
   whatever Node created it.
2. **`--skip-volta` becomes a no-op** with a notice, removed in 3.1, instead of being deleted now.
3. **"A server deploy gets Node 26.15 without Volta"** (the issue's done-when). This plan documents
   the server step (install mise or the system Node from `.node-version`, or `FROM node:26.15.0` in a
   Dockerfile) and proves it locally with mise on a generated SSR app (`mise install`, build,
   `pnpm start`). A real server deploy belongs to RIN-413, which applies the deploy reference to
   om-om.
4. **Other apps** keep their Volta pins until their own alignment issue; the guide section is their
   checklist.

---

### Task 0: Branch

- [x] **Step 1:** `git switch -c feat/node-version master`.

### Task 1: `.node-version` in templates and CI

**Files:**

- Create: `templates/base/.node-version` (`26.15.0` and a newline)
- Modify: `templates/base/.github/workflows/ci.yml`, `e2e.yml` (`node-version-file: .node-version`)
- Modify: `tests/scaffold.test.js`

- [x] **Step 1: Failing tests.** pnpm scaffold: `.node-version` exists, matches `/^\d+\.\d+\.\d+\n$/`,
      and equals `engines.node` without `>=`; both workflows contain `node-version-file: .node-version`
      and no `node-version: '`. npm and Yarn scaffolds: both workflows still contain
      `node-version-file`. Run: FAIL.
- [x] **Step 2:** Add the file and change both workflows.
- [x] **Step 3:** `pnpm test` passes.
- [x] **Step 4: Commit** `feat(template): pin Node with .node-version (RIN-412)`. (4fce057; 14 tests
      failed on the missing file first, then 122/122.)

### Task 2: CLI without Volta

**Files:**

- Modify: `bin/cli.js` (remove the prompt, `useVolta`, `volta pin`; `--skip-volta` prints
  `--skip-volta is deprecated and ignored: generated apps pin Node in .node-version.`)
- Modify: `README.md` (flags), `AGENTS.md` (CLI lifecycle line)
- Modify: `tests/` (a CLI test that `--skip-volta --yes` still scaffolds and prints the notice, if the
  existing CLI tests can run the binary with `--skip-install --skip-git`; otherwise a unit test of
  the option handling)

- [x] **Step 1: Failing test** for the notice. Run: FAIL.
- [x] **Step 2:** Change `bin/cli.js`. `grep -n -i volta bin` prints only the deprecated option.
- [x] **Step 3:** `pnpm test`, `pnpm lint` pass. `node bin/cli.js demo --yes --skip-install
  --skip-git --skip-skills` in a scratch folder creates `.node-version` and asks nothing about Volta.
- [x] **Step 4: Commit** `feat(cli): drop Volta pinning (RIN-412)`. (d64ebea; new `tests/cli.test.js` runs
      the real binary; the notice test failed first, then 124/124.)

### Task 3: This repository

**Files:**

- Create: `.node-version` (`26.15.0`)
- Modify: `package.json` (remove `volta`), `.github/workflows/ci.yml` (`node-version-file`),
  `AGENTS.md` ("Volta-pinned in this repo" → ".node-version")

- [x] **Step 1:** Make the changes. `pnpm install --frozen-lockfile` still passes.
- [x] **Step 2: Commit** `chore: pin this repo's Node with .node-version (RIN-412)`. (fbea326; the root
      `.node-version` is not packed, `files` only ships `templates/base/.node-version`.)

### Task 4: Upgrade guide

**Files:**

- Modify: `docs/upgrade-guide.md`: new "### Move from Volta to `.node-version`" next to "Move from
  Node 24 to Node 26", whose step 1 now says "write `.node-version`" instead of `volta pin`.
- Modify: `docs/stack.md` (runtime row)

The new section, per app: delete `package.json#volta`, write `.node-version`, switch CI to
`node-version-file`, keep `engines` in step. Per machine (once): install mise, enable idiomatic
version files, set a global Node, reinstall global CLIs, then remove Volta. Per server: install Node
from `.node-version` (mise, or the system package at that version), or pin the Docker image tag;
restart the process manager.

- [x] **Step 1:** Write it. `grep -rn -i volta` lists only this section, CHANGELOG-style history and
      plan files.
- [x] **Step 2:** `pnpm format:check` passes.
- [x] **Step 3: Commit** `docs(upgrade): move from Volta to .node-version (RIN-412)`. (b2795bb; the guide
      also has the per-server steps from the 2026-12-12 Linear notes.)

### Task 5: Remove Volta from the user's machine (user steps; Claude assists)

When: right after this branch merges, before the 3.0.4 refresh. Nothing in the starter needs it,
but the 3.0.4 checks then run on mise's Node. Volta also provides global CLIs, so it goes last.

- [x] **Step 1 (user):** `curl -fsSL https://mise.run/zsh | sh`, open a new shell, `mise --version`.
- [x] **Step 2 (user):** `mise settings add idiomatic_version_file_enable_tools node` and
      `mise use -g node@26.15.0`.
- [x] **Step 3 (user, Claude checks each):** reinstall every global CLI from `volta list all`
      (2026-12-12) as its own mise tool, so it survives Node upgrades (`mise use -g npm:<package>`). On 2026-12-13 the user uninstalled
      ccr, auggie, astro-ls, codex-auth, node1 (`note`) and the global typescript 5.3.3; four remain:

      | Command(s) | Package (Volta version) | Note |
      |---|---|---|
      | `ccstatusline` | `ccstatusline` (2.2.22) | Claude Code status line: check it still renders |
      | `codex` | `@openai/codex` (0.155.1) | |
      | `tsc` | `typescript@7` (replaces `@typescript/native-preview`'s `tsgo`) | Previews are prerelease-only, so mise's `latest` finds none; the `tsgo-lsp` plugin now falls back to global `tsc` (2026-12-14) |
      | `ncu`, `npm-check-updates` | `npm-check-updates` (17.1.13) | |

      Volta also holds 16 Node versions (16.20.2 to 26.15.0). Don't copy them over: mise installs a
      version the first time a project's `.node-version` asks for it.

- [x] **Step 4 (user):** remove `VOLTA_HOME` and `$VOLTA_HOME/bin` from `~/.zshrc`, open a new shell,
      check `which node` is mise's, `node --version` is 26.15.0, and every command in the table runs.
      Then delete `~/.volta`.
- [x] **Step 5:** mise ignores the `volta` field in `package.json`, so an app with only a Volta pin
      now gets the global 26.15.0 locally. Fine for apps being aligned to 26. For a dormant app on old
      Node (for example cms-vanglaini on 16), add a `.node-version` before working on it.

Servers are not part of this task. Each app's Linear issue has a comment saying what its server
needs (2026-12-12): pm2 through Volta for RIN-415, 418, 420, 434, 435, 439, 443, 448; building on
the server for RIN-429 and 440; release scripts for RIN-414; to check by hand for RIN-417, 436,
437, 438, 441, 446, 447. Static-only apps and Docker images need nothing.

Done 2026-12-14: mise 2026.12.7 via curl; global node 26.15.0 plus `npm:@openai/codex`,
`npm:ccstatusline`, `npm:npm-check-updates`, `npm:typescript@7`. `~/.volta` deleted. Its first
delete hit "directory not empty": the tmux server predated the `~/.zshrc` edit, so Claude Code's
`ccstatusline` status line (every 10 s) ran a Volta shim mid-delete and Volta rebuilt its skeleton.
Fixed by clearing `VOLTA_HOME` and `~/.volta/bin` from tmux's global environment. Windows Volta
stays on WSL's PATH via interop (zsl-kot, RIN-445).

### Task 6: Verify

- [x] **Step 1:** `pnpm verify:templates --output ~/.cache/arsi-rin412` (18/18) and `verify:browser`.
      (2026-12-14: 18/18; every app has `.node-version`. `verify:browser` first failed to launch:
      `^1.65.2` now resolves Playwright 1.66.0, which needs Chromium build 1259. After
      `playwright install chromium` it passed, 4/4 in each of the three sample apps. Playwright 1.66
      is part of the 3.0.4 refresh. One suite took 2.3 min again, the RIN-411 slowdown.)
- [x] **Step 2 (after Task 5):** in the generated `rr-fs-graphql-rq-shadcn-tailwind-ssr` app with mise
      active: `mise current node` prints 26.15.0, then `pnpm build` and `pnpm start` serve the app.
      This stands in for the server step; RIN-413 does a real server. (2026-12-14: `mise current
      node` 26.15.0, build passed, `PORT=3417 pnpm start` answered 200 with SSR markup, served by
      `~/.local/share/mise/installs/node/26.15.0/bin/node`.)
- [x] **Step 3:** Tick this plan, update the portfolio plan's S5 entry, comment on RIN-412, delete
      `~/.cache/arsi-rin412`, merge into master locally. Commit `docs(plan): record RIN-412`.
