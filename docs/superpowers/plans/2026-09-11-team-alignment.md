# Team starter alignment implementation plan

**Goal:** Apply the approved review fixes and align generated applications with the team's current frontend workflow.

**Architecture:** Preserve base + routing + UI composition and all 18 combinations. Keep the demonstration backend-free and request/app scoped. Use the current checkout on `feat/team-starter-alignment`; leave the pre-existing untracked `.codex` untouched.

**Approved design:** The repository review and portfolio comparison in this conversation, accepted on 2026-09-11. Implementation includes all recommendations: fixes, codegen, conventions, CRUD reference, CI, package verification, provenance, and migration/deployment guidance.

## Constraints and decisions

- Node >=24.12.0, pnpm, existing tested dependency versions; no Apollo, ESLint, or Prettier additions.
- Keep existing router/UI flags and default; document React Router + shadcn and TanStack Router + Mantine as two supported team paths.
- Retain npm and Yarn CLI choices; generate manager-specific CI and document supported Yarn modern usage. pnpm is the team default.
- No changes to sibling portfolio applications, no publishing, deployment, or automatic commits.
- Authentication roles, cookies, redirects, notifications, and upload progress remain application integrations documented in the upgrade guide.

## Tasks

- [x] Fix reusable UI contracts: empty calendar stays empty; optional inclusive min/max dates; year/month navigation respects bounds; links remain anchors and callback pagination uses buttons. Add rendered/component regressions and verify a generated shadcn app.
- [x] Fix currency precision with an executable zero-decimal regression. Support TypeScript-tagged and `.graphql` operations, exclude generated sources, disable embedded-language formatting, map the team's Date scalar, and ship both operation styles. Verify codegen followed by formatting and typecheck.
- [x] Replace the local table-only demo with a paginated project CRUD reference. Keep a typed, isolated in-memory store; filters and page in nuqs; typed query keys with targeted invalidation; loading/error/empty states; create/edit form and explicit delete confirmation. Test filtering, paging, CRUD, invalid inputs, cancellation, and store isolation, then browser-test the UI.
- [x] Generate `.github/workflows/ci.yml` for the selected manager and record `{name, version, routing, ui, renderMode, packageManager}` in `package.json#arsiStarter`. Framework SPA exposes preview only; SSR retains production start. Test actual CLI composition and ensure packaged assets compose correctly.
- [x] Run representative browser tests in root CI with reliable child-process cleanup. Validate shipped code before codegen so regeneration cannot hide stale artifacts. Run a packed CLI smoke check, and retain matrix logs as artifacts.
- [x] Update root/generated documentation and agent instructions: feature colocation, two team paths, codegen/scalars/enums/fragments, Query policy/SSR adapters, typed pagination and mutations, static hosting fallback vs Node SSR, provenance, and upgrade limits.
- [x] Verify root lint/tests/type contracts/formatting, fresh 18-combination matrix, browser smoke, npm/Yarn representative installation where feasible, package inspection, and independent code review. Record exact evidence and remaining limits.

## Review checkpoints

Each behavioral change gets an independently derived regression before implementation. Review UI work separately while base/scaffolder work proceeds. Final review covers cross-layer composition and advertised commands. Do not infer published or hosted-CI success from local verification.

## Completion evidence

See [the implementation and verification record](../../2026-09-11-team-alignment.md). All planned work and independent review are complete.
