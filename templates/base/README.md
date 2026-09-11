# Arsi frontend

A working reference for React, typed GraphQL requests, Query caching, URL state, tables,
forms and validation. Your selected UI and routing layers are already connected.

Use Node 24.12 or newer and pnpm. Install dependencies with `pnpm install`, then run
`pnpm dev`. The project table and Mantine/shadcn form examples use local demo data;
a backend is not needed.

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build` | Generate route types, typecheck with TypeScript 7, build |
| `pnpm typecheck` | Route generation and TypeScript 7 checking |
| `pnpm lint` | Oxlint with type-aware checks |
| `pnpm lint:fix` | Apply lint fixes |
| `pnpm format` / `pnpm format:check` | Oxfmt write/check |
| `pnpm test` | Transport and cache regression tests |
| `pnpm codegen` | Generate typed operations using the configured schema |

## Connect your backend

Copy `.env.example` to `.env`. Set `VITE_BASE_URL` to the Laravel backend root and
`VITE_BASE_GRAPHQL_URL` to the full GraphQL endpoint. Set `GRAPHQL_SCHEMA` to your actual
schema path or URL before adding real operations; the included schema is only an example.

Run `pnpm codegen` after changing `app/graphql/*.graphql`. Generated files in `app/gql/`
are included so the app typechecks before backend setup; do not edit them by hand.

`app/lib/viewer-query.ts` demonstrates typed operations and forwarding the query signal.
`app/lib/graphql-client.ts` supports JSON, nested uploads and one CSRF refresh/retry.
Its regression tests ship alongside it for reuse during upgrades.

## Agent tooling

`AGENTS.md` is the single instruction file for coding agents; `CLAUDE.md` imports it. Replace its
`Project` section once the requirements are known. Skills for the selected libraries live in
`.agents/skills/` (Codex) with symlinks in `.claude/skills/` (Claude Code); they are committed, so a
fresh clone needs nothing extra. TanStack skills come with `node_modules` and are loaded through
`npx @tanstack/intent@latest list` / `load`.

- Claude Code asks once to approve the project MCP server in `.mcp.json`; Codex loads
  `.codex/config.toml` after you trust the project folder.
- `npx skills update -y` refreshes the skills; `npx skills experimental_install` restores them
  from `skills-lock.json`.
- The Claude Code hook in `.claude/settings.json` runs `oxlint --fix` and `oxfmt` on edited files
  and needs `jq` installed.

## Reference examples

- `app/components/starter-screen.tsx`: UI starter; Mantine/shadcn include form validation,
  a confirmation modal and notifications.
- `app/components/data-example.tsx`: TanStack Table 9, Query and shareable `?q=` state.
- `app/components/app-providers.tsx`: theme and UI providers.
- `app/lib/query-client.ts`: retry policy and isolated QueryClient factory.
- `app/lib/parse-graphql-errors.ts`: Laravel validation messages and GraphQL errors.

Queries retry bounded transient failures; mutations are not automatically retried except
for the transport's single CSRF-expiry recovery. Authentication redirects are application
decisions: add them after your login and maintenance routes exist.

React Router framework builds support SSR or SPA. For SSR, `pnpm start` runs the generated
server. `app/sessions.server.ts` reads `SESSION_SECRET` at runtime when you opt into sessions.
Do not put session secrets in `VITE_*` variables, and create authenticated clients/caches per
server request. Browser cookies are not automatically forwarded by Node fetch.

For migration instructions and the maintained stack matrix, see the scaffolder's
`docs/upgrade-guide.md` and `docs/stack.md`.
