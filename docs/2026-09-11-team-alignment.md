# Team starter alignment

Implemented on 2026-09-11 after the repository review and comparison with frontend projects
under `~/Projects`. The comparison covered 57 frontend-related manifests, with representative
code/configuration checks in Bumro, Vanglaini CMS, AICS library, OmOm and audio applications.
Sibling applications were not changed.

## Alignment decisions

- Preserve both recurring team paths: React Router with shadcn for web/business applications,
  and TanStack Router with Mantine for CMS applications. Keep all 18 combinations and the CLI default.
- Support both `.graphql` files and colocated tagged TypeScript operations. Exclude generated
  documents from discovery, map `Date`/`DateTime`, and disable embedded-language formatting so
  formatting cannot invalidate the generated operation lookup map.
- Demonstrate feature colocation, URL filters/pagination, typed query keys, cancellation,
  mutations, targeted invalidation, form validation and explicit deletion confirmation.
- Keep authentication redirects, permissions, notification policy, upload progress and SSR
  cookie adapters application-specific; the upgrade guide explains the integration boundaries.
- Keep pnpm as the default and validate npm and modern Yarn 4 separately. Generated CI uses
  the selected manager and its lockfile. Starter version/options are recorded in `arsiStarter`.

## Fixes delivered

- Empty calendars remain empty; optional inclusive bounds replace hardcoded dates. Date,
  month and year navigation share the bounded view, including when reopening the popover.
- Pagination links retain anchor semantics; callback controls are buttons. Ellipses have valid
  list markup and page generation uses bounded allocation for large page counts.
- Currency formatting respects the requested decimal precision, including zero decimals.
- Framework SPA output exposes a local preview command; production `start` remains SSR-only.
- The local project store shares its QueryClient's lifetime, preserving writes across screen
  remounts without sharing mutable state between server requests. Demo data resets on reload.
- Generated CI, root browser checks, frozen reinstall checks and packed CLI verification are
  included. The matrix builds committed operation artifacts before codegen can regenerate them.

## Verification

All checks below passed locally on the final implementation:

| Check                                                                        | Result / retained local evidence                                                                                                       |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Root lint, tests, type contracts, formatting and diff check                  | 90 tests; all commands passed                                                                                                          |
| Fresh pnpm matrix                                                            | 18/18; `/tmp/arsi-matrix-1gGahQ/results.json` and adjacent logs                                                                        |
| Generated regression suites                                                  | 65 tests per Mantine/Tailwind app; 74 per shadcn app                                                                                   |
| npm installation, `npm ci`, codegen, quality checks and builds               | Basic SPA + Tailwind; `/tmp/arsi-matrix-0Ba1af`                                                                                        |
| Yarn 4 installation, immutable reinstall, codegen, quality checks and builds | TanStack Router + Mantine; `/tmp/arsi-matrix-aIFCnq`                                                                                   |
| Production browser smoke                                                     | Mantine SPA, shadcn framework SSR and plain Tailwind SPA from the final matrix                                                         |
| Calendar interaction check                                                   | Empty future-bounded calendar opens the correct year; usable month buttons, correct disabled days, and date mode restored on reopening |
| Installed packed CLI                                                         | Fresh app install/check/test/build, required packaged assets and refusal to overwrite an existing target; `/tmp/arsi-package-iBkM3I`   |
| Independent review                                                           | Store/cache and calendar view findings fixed; follow-up found no remaining blocker                                                     |

Browser checks cover form validation, dialogs/focus, themes, CRUD, cancellation of deletion,
URL filtering/pagination, page clamping after deletion, reload behavior, mobile overflow and
browser errors. They used the existing Chromium executable at
`/home/ringu/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome`; CI installs Playwright's
matching Chromium revision. Temporary evidence paths are local artifacts, not committed files.

Validation used Node 24.12.0. The locally installed standalone pnpm can report its embedded
Node 20.11.1 in engine warnings; generated script execution used Node 24.12.0. Yarn validation
used temporary Corepack shims. Existing TanStack route-tool circular-dependency warnings did
not fail validation.

The GitHub Actions workflows have been validated through their local commands; hosted CI has
not been run. No commit, push or package publication was performed.
