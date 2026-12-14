# Agent guidelines

## Project

`create-arsi-frontend` is a CLI scaffolder and a maintained upgrade reference for the frontend
portfolio. Read `docs/stack.md` and `docs/upgrade-guide.md` before changing stack conventions.
The initial findings are in `docs/2026-09-09-project-review.md`.

- Package manager: pnpm (see `packageManager` in package.json).
- Runtime: Node >=26.15.0 (Active LTS; pinned in `.node-version`); ES modules.
- Generated stack: React 19, TypeScript 7, Vite 8, typed GraphQL, TanStack Query/Table and URL state
  (TanStack Router `validateSearch`, nuqs on React Router).
- Routing: React Router basic SPA, explicit/file-based framework SPA/SSR, or TanStack Router SPA.
- UI: Mantine, shadcn/Base UI + Tailwind, or plain Tailwind.
- Tooling: Oxlint + type-aware tsrs, Oxfmt, Vitest. No ESLint, Prettier, Antfu or Apollo Client.

## Commands

```bash
pnpm install
pnpm lint                 # Always run after changes
pnpm lint:fix
pnpm format
pnpm format:check
pnpm test                 # CLI composition, plus the shipped base unit tests (vitest.config.ts)
pnpm test:types           # Compile-time GraphQL operation contracts
pnpm verify:templates     # Fresh install/codegen/lint/tests/typecheck/build for all 18 combinations
pnpm verify:templates --routing tanstack-router --ui mantine
pnpm verify:templates --offline  # Dependencies must already be cached
pnpm verify:browser /tmp/arsi-ci # UI smoke and Playwright on 5 apps (each router and render mode)
pnpm verify:package             # Install and exercise the packed CLI
pnpm check:versions             # Ranges behind npm latest, with release age (report only)
npm pack --dry-run        # Inspect actual package contents
```

`prepublishOnly` runs root validation; it does not publish. A release needs the generated matrix
as well. `scripts/ui-smoke.mjs` checks running Mantine/shadcn app URLs with Playwright; set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE` only if using an existing browser executable.

Generated apps expose `dev`, `build`, `typecheck`, `lint`, `lint:fix`, `format`, `format:check`,
`test`, `test:coverage`, `test:e2e` and `codegen`. Framework apps also expose `build:production` and `build:staging`; SSR exposes `start`.
`build` includes route type generation and TypeScript 7 checks.

## Composition boundaries

```text
bin/cli.js                       prompts, flags, install/git/skills lifecycle
bin/scaffold.js                  validation and deterministic filesystem composition
bin/agent-skills.js              skill sources per routing/UI choice and the `skills` CLI runner
 templates/base/                common dependencies/config, transport, Query, table example
 templates/features/routing/    entry points, routes, Vite/TS config, build/typecheck commands
 templates/features/ui/         UI providers, styles, examples, UI-specific dependencies
 tests/                         composition and compile-time transport contracts
 scripts/                       generated matrix and browser verification
 docs/                          stack baseline and upgrade reference
```

- Composition is base + routing + UI. Keep duplicate runtime/tool dependencies out of UI layers.
- Routing owns tsconfig, Vite config and build/typecheck commands. UI must never overwrite them.
- Each UI provides named `AppProviders` and `StarterScreen` exports. Shared `ReferenceScreen`
  adds the router-independent data example. Mount providers for error/not-found/pending screens.
- `gitignore` files are concatenated and renamed to `.gitignore` in generated projects.
- One shared GraphQL client and colocated regression suite ship in base; do not recreate copies.
- Include generated example operation types so a fresh scaffold builds without a backend.
- Never overwrite an existing target directory. Git initializes on `dev`.
- Base owns `AGENTS.md`, `CLAUDE.md` and `.claude/settings.json`; UI layers own `.mcp.json` and
  `.codex/config.toml`. Skills are downloaded by the CLI, never vendored into templates.
  Generated apps target Claude Code and Codex only.

## Agent tooling in this repository

Project skills live in `.agents/skills/` (Codex) with symlinks in `.claude/skills/` (Claude Code):
`shadcn`, `react-router`, the three Mantine skills and oxc's `migrate-oxlint`/`migrate-oxfmt` for
the upgrade-reference workflow. `.mcp.json` declares the shadcn and Playwright MCP servers. The
hook in `.claude/settings.json` runs `oxlint --fix` and `oxfmt` on edited files. See
`docs/stack.md#agent-tooling` for sources.

## Code conventions

- Two-space indent, single quotes, no semicolons, ES5 trailing commas, LF.
- Oxfmt sorts imports; use `import type` for types.
- App alias is `~/*` -> `./app/*`. No `baseUrl` or legacy TypeScript compiler plugins.
- Strict TypeScript; handle unused variables. Function declarations for components.
- Destructure component props. Kebab-case filenames; PascalCase component/type names.
- For Tailwind classes use `cn` and CVA where appropriate; shared UI-independent examples may
  use scoped CSS. Keep Mantine core styles before package styles.
- Shadcn primitives are Base UI. Use `render` composition, not Radix `asChild`.
- React Compiler uses the tested stable Babel preset through the Rolldown plugin.

## Data and errors

- Forward TanStack Query's AbortSignal into `graphqlRequest`.
- Preserve typed-document result/variable inference, immutable nested uploads, ClientError shapes,
  multipart field order and one checked CSRF retry.
- Browser credential handling does not create a Node cookie jar. SSR cookie forwarding/refresh
  requires an explicit per-request adapter; bearer tokens must also remain request-scoped.
- Never put server secrets in `VITE_*` variables. Sessions stay in `.server.ts` modules.
- Create QueryClient instances per app/server request; clear identity-specific data on auth changes.
- Keep redirects, business roles and UI notifications out of the transport.
- Use try/catch for asynchronous error handling where recovery/reporting is needed; propagate
  failures otherwise. Do not silently swallow transport errors.

## Validation and releases

- Use Vitest for behavioral regressions. Generated transport and query tests are published assets.
- Run the relevant generated apps after changing templates; repository lint alone is insufficient.
- Template sources are formatted as a generated app formats them (the root `format` skips
  `templates/`). `tests/scaffold.test.js` runs `oxfmt --check` on uninstalled scaffolds, so format
  an edited template file from a generated app, or with its `.oxfmtrc.json`.
- Verify package peer compatibility before upgrading majors. Mantine packages move together.
- Document retained major versions and migration steps; don't substitute `latest` for verification.
- Commits: `<type>(<scope>): <subject>`, conventional types (`feat`, `fix`, `docs`, `style`,
  `refactor`, `test`, `chore`). Preserve unrelated existing work.
