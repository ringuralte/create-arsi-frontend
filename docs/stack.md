# Maintained frontend stack

Version baseline checked against npm on 2026-12-14. Template manifests are the source of truth;
generated lockfiles record each application's exact dependency resolution.

| Area                 | Baseline                                                                             | Reference location                                                                    |
| -------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Runtime              | Node 26.15+ (LTS), React / React DOM 19.3.1                                          | `templates/base/package.json`                                                         |
| Compiler/build       | TypeScript 7.0.2, Vite 8.4.2                                                         | Base manifest and routing `tsconfig.json` / `vite.config.ts`                          |
| React Compiler       | 1.0.0, plugin-react 6.3.1, Rolldown Babel plugin 0.3.2                               | Routing Vite configs                                                                  |
| React Router         | 8.5.4, basic SPA or framework SPA/SSR                                                | `templates/features/routing/{basic-spa,rr-graphql-rq,rr-fs-graphql-rq}`               |
| TanStack Router      | 1.171.0, file-based SPA                                                              | `templates/features/routing/tanstack-router`                                          |
| Query                | TanStack Query 5.108.7                                                               | `templates/base/app/lib/query-client.ts`                                              |
| GraphQL              | Local fetch client, GraphQL 17.1.0 (codegen/tests), typed documents 3.2.0            | `templates/base/app/lib/graphql-client.ts`                                            |
| Code generation      | CLI 8.0.0, client preset 7.0.1                                                       | `templates/base/codegen.ts`, `app/graphql`, `app/gql`                                 |
| URL state            | TanStack Router `validateSearch` + Zod; nuqs 2.10.3 on React Router                  | Routing `app/hooks/use-project-filters.ts`, `app/features/projects/project-search.ts` |
| Tables               | TanStack Table 9.3.1                                                                 | `app/components/data-example.tsx`                                                     |
| Validation           | Zod 4.6.7                                                                            | UI `app/components/starter-screen.tsx`                                                |
| Mantine              | 9.9.1 core/hooks/form/dates/modals/notifications, dayjs 1.11.23                      | `templates/features/ui/mantine`                                                       |
| shadcn               | Base UI 1.9.0, shadcn CLI 4.24.1, Tailwind 4.3.5                                     | `templates/features/ui/shadcn-tailwind`                                               |
| shadcn forms         | React Hook Form 7.93.0, @hookform/resolvers 7.0.15                                   | shadcn starter screen                                                                 |
| shadcn dates         | React DayPicker 10.0.3, date-fns 4.4.0                                               | Calendar components                                                                   |
| shadcn themes/toasts | next-themes 0.4.6, Sonner 2.0.8                                                      | shadcn AppProviders                                                                   |
| Lint/format          | Oxlint 1.97.0, tsrs 7.1.0-rc.4, Oxfmt 0.82.0, TanStack Query lint 5.108.7            | Base `.oxlintrc.json` (jsPlugins, alpha) / `.oxfmtrc.json`                            |
| Tests/hooks          | Vitest 5.1.2 (+ coverage-v8), Husky 9.1.7, lint-staged 17.7.0, commitlint 21.3.0     | Base package and shipped tests                                                        |
| Component tests      | Testing Library 16.3.3, user-event 14.6.15, jest-dom 8.0.0, jsdom 31.3.0, MSW 3.0.10 | `app/test/` (base, routing `render.tsx`, UI `test-providers.tsx`)                     |
| End-to-end tests     | Playwright 1.66.0, Chromium, fake Sanctum/Lighthouse API (local or manual `e2e.yml`) | Base `e2e/`, `playwright.config.ts`                                                   |

All routing choices compose with Mantine, shadcn/Base UI, or plain Tailwind. The two framework
choices each support SSR and SPA; this produces 18 verified combinations. UI layers never replace
the routing layer's compiler configuration or typecheck script.

## Compatibility decisions

- TypeScript 7 is the stable `typescript` package and provides `tsc`. Remove old `tsgo` preview
  pins, `baseUrl`, `ignoreDeprecations`, and compiler language-service `plugins`. The current
  codegen, router generation and Oxc setup are checked with TypeScript 7. Microsoft documents
  [stable installation and the separate TypeScript 6 API package](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/).
- The GraphQL client is local (`app/lib/graphql-client.ts`, plain `fetch`) since 3.1.0.
  graphql-request 7.4.0 declares only `graphql` 14–16 and its successor, Graffle, has no stable
  release. Codegen emits typed strings (`documentMode: 'string'`), so `graphql` is only a
  devDependency for codegen and tests. Before a `graphql` major, check the codegen and MSW peers.
- React Compiler uses its stable Babel implementation with Babel 7.29.7. Vite's native Rust
  compiler option is experimental; the official
  [Babel setup](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react#babel-react-compiler)
  is the baseline here. Vite and React Refresh still use Vite 8's native tooling. Babel 8 is
  held back: `babel-plugin-react-compiler` 1.0.0 still depends on Babel 7 types.
- Node 26 is the Active LTS and the runtime baseline; Node types stay on 26.x to match it.
  Generated apps pin the exact version in `.node-version` (read by mise, fnm and CI), not Volta.
- Mantine package versions must move together; core has an exact hooks peer dependency.
- pnpm 12 is pinned (3.0.0). Since pnpm 11, installs skip releases younger than one day
  (`minimumReleaseAge`) and write a `minimumReleaseAgeExclude` list into `pnpm-workspace.yaml`
  when a manifest range can only be met by such a release. Keep template ranges at versions that
  are at least a day old so fresh scaffolds don't get that file. pnpm 12 hands off to the version
  pinned in an existing project's `packageManager`, so older projects keep their pnpm.
  `pnpm/action-setup` must be v6 or newer for pnpm 11+.
- TanStack Router plugin/CLI/core release versions differ. Their independently current versions
  are installed and verified together; do not force identical numbers across those packages.
- Component tests run in jsdom (31 needs Node 24.15+ or 26, which the Node 26 baseline covers).
  MSW 3 fakes the network, so tests use the real transport. Handlers take codegen documents,
  so fake responses are type-checked, and a request no handler answers fails the test. On React Router, `renderWithProviders` uses nuqs's testing adapter: the app's
  adapter reads `window.location`, which `createRoutesStub` never sets, so `?q=` in a test URL
  would be lost. TanStack Router tests read the in-memory router's location.
- URL state follows the router. TanStack Router validates search params itself (`validateSearch`
  with the shared Zod schema, `stripSearchParams` for defaults), so TanStack apps do not ship
  nuqs. React Router 8 still returns untyped `URLSearchParams`, so its layers keep nuqs.
- TanStack Table 9 uses the new reactive table API. Its
  [migration guide](https://tanstack.com/table/latest/docs/framework/react/guide/migrating)
  explains how older `useReactTable` consumers can transition.

## What belongs in the common baseline

The form demonstrates local validation, field errors, success notification, a confirmation dialog,
and theme selection. The table demonstrates Query state, React Compiler-compatible Table 9
rendering, and a filter that survives reload through the router's URL state. The typed GraphQL query example is
separate, so booting a scaffold never calls a production backend.

The common data reference now includes a paginated in-memory project API, create/edit/delete,
typed filter-aware query keys, AbortSignal propagation, previous-page data and targeted list
invalidation. Data is isolated per app QueryClient and resets on reload. Feature support code
lives outside route discovery in `app/features/projects/`.

Codegen discovers `.graphql` and tagged TypeScript operations throughout `app/`, excludes
generated files, and maps Date/DateTime/Upload explicitly. Embedded GraphQL formatting is
disabled to preserve exact tagged-document lookup strings. Both authoring formats ship with
generated types and a runtime document regression.

Two team paths remain supported: React Router framework + shadcn for business/web applications,
and TanStack Router SPA + Mantine for CMS/admin applications. SPA versus SSR remains explicit;
the existing CLI default is unchanged. Generated applications include a package-manager-specific
GitHub Actions quality gate and `package.json#arsiStarter` provenance. pnpm is the team default;
npm and modern Yarn 4 (node-modules linker) are additional supported install choices.

The transport and query cache do not import a UI library or hardcode `/login` redirects. Route
guards, roles and authentication error handling belong to each application. Scope cache/client
instances per browser application or server request, and clear authenticated caches when the
identity changes.

Portfolio-specific libraries remain opt-in: rich text editors, DOM sanitization, charts, upload
croppers, payments, Reverb/WebSockets, media players, Electron/Tauri and service workers. Add these
when the application needs them, then record the integration and its verification. Apollo Client
is intentionally absent from new-project paths; existing Apollo apps can migrate separately.

## Agent tooling

Generated apps target Claude Code and Codex. Sources verified 2026-09-11; re-check them when the
matching library moves, because each skill is versioned with its library.

| Library            | Delivery                                                                                                                                                                        | Source                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Mantine 9          | Skills `mantine-form`, `mantine-combobox`, `mantine-custom-components` via `npx skills add mantinedev/skills`; MCP `@mantine/mcp-server` (experimental, tracks `@mantine/core`) | https://mantine.dev/guides/llms/                                   |
| shadcn 4 / Base UI | Skill `shadcn` via `npx skills add shadcn-ui/ui`; MCP built into the CLI (`shadcn mcp`)                                                                                         | https://ui.shadcn.com/docs/skills · https://ui.shadcn.com/docs/mcp |
| React Router 8     | Skill `react-router` via `npx skills add remix-run/react-router` (covers framework, data and declarative modes; `remix-run/agent-skills` is archived)                           | https://github.com/remix-run/react-router/tree/main/.agents/skills |
| TanStack Table 9   | Skills inside `@tanstack/react-table` and `@tanstack/table-core` (TanStack Intent)                                                                                              | https://tanstack.com/table/latest/docs/agent-skills                |
| TanStack Router    | Skills inside `@tanstack/router-core` ≥ 1.171 and `@tanstack/router-plugin` (TanStack Intent)                                                                                   | https://tanstack.com/intent/latest/docs/overview                   |
| Oxlint / Oxfmt     | Claude Code `PostToolUse` hook and Codex instructions from the official guide                                                                                                   | https://oxc.rs/docs/guide/usage/coding-agents.html                 |

GitHub-hosted skills are installed by `bin/agent-skills.js` after dependency installation and
committed with `skills-lock.json`. TanStack skills need no download: `package.json#intent.skills`
allows `@tanstack/*` and the managed `intent-skills` block in `AGENTS.md` tells agents to run
`npx @tanstack/intent@0.5.7 list` / `load`. No official skills or MCP servers exist yet for
Tailwind, Base UI, TanStack Query/Form, nuqs, Zod, Vite or Vitest; do not vendor community
substitutes into the templates.

Everything agent tooling downloads or runs is pinned to an exact version, never `@latest`:
`skills@x.y.z` in `bin/agent-skills.js`, `@tanstack/intent@x.y.z` in `AGENTS.md`, and
`@playwright/mcp` / `shadcn` in this repository's `.mcp.json`. MCP servers start every session
with the developer's access, so generated apps run them with `npx --no-install` from an exact
devDependency (`shadcn`, `@mantine/mcp-server`). That copy comes through the lockfile and
pnpm's release-age check, and npx fails instead of downloading when it is missing.
`pnpm check:versions` lists these pins next to the manifest ranges.

## Keeping this reference current

1. Run `pnpm check:versions` and check peer requirements; update base once, then router/UI-specific
   packages. Skip rows marked `TOO NEW` (under a day old) until the next cycle.
2. Read major-version migration notes before changing APIs or configuration.
3. Run root lint, tests and type fixtures, then the entire generated-app matrix.
4. Exercise forms, dialogs, themes, URL filters and error screens in a browser.
5. Update this table and `docs/upgrade-guide.md` when a migration requires code changes.
6. Inspect `npm pack --dry-run` so transport tests, generated types, dotfiles and upgrade docs ship.

Do not use a green repository lint result as evidence that every generated combination builds.
`scripts/verify-templates.js` records the checks against actual generated applications.
