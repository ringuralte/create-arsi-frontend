# Arsi frontend

A working reference for React, typed GraphQL requests, Query caching, URL state, tables,
forms and validation. Your selected UI and routing layers are already connected.

Use Node 26.15 or newer and the selected package manager. Install dependencies with `pnpm install`,
then run `pnpm run dev`. The project table and Mantine/shadcn form examples use local demo data;
a backend is not needed.

Run each script with `pnpm run <script>`:

| Script                    | Purpose                                                  |
| ------------------------- | -------------------------------------------------------- |
| `dev`                     | Development server                                       |
| `build`                   | Generate route types, typecheck with TypeScript 7, build |
| `typecheck`               | Route generation and TypeScript 7 checking               |
| `lint`                    | Oxlint with type-aware checks                            |
| `lint:fix`                | Apply lint fixes                                         |
| `format` / `format:check` | Oxfmt write/check                                        |
| `test`                    | Transport and cache regression tests                     |
| `codegen`                 | Generate typed operations using the configured schema    |

## Connect your backend

Copy `.env.example` to `.env`. Set `VITE_BASE_URL` to the Laravel backend root and
`VITE_BASE_GRAPHQL_URL` to the full GraphQL endpoint.

The included `schema.graphql` is only an example. Replace it with your backend's schema and
commit it, so codegen, CI and builds work offline and schema changes show up in review. With
Lighthouse, print it from the backend (`php artisan lighthouse:print-schema > schema.graphql`,
run wherever the backend runs, such as its Docker container). For a one-off run against a live
endpoint instead, set `GRAPHQL_SCHEMA` to its URL or another schema path.

Run `pnpm codegen` after changing any `.graphql` file or `graphql(...)` operation in `app/`.
TypeScript operations can be colocated beside a feature or route. Generated files in `app/gql/`
are included so the app typechecks before backend setup; do not edit them by hand.

`app/lib/viewer-queries.ts` demonstrates typed operations and forwarding the query signal.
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
- `app/components/data-example.tsx`: paginated project CRUD with shareable `?q=` / `?page=` state.
- `app/features/projects/`: isolated local API, typed query keys/options, editor, and regressions.
- `app/graphql/update-profile.ts`: tagged TypeScript operation; `viewer.graphql` shows the other supported format.
- `app/components/app-providers.tsx`: theme and UI providers.
- `app/lib/query-client.ts`: retry policy and isolated QueryClient factory.
- `app/lib/parse-graphql-errors.ts`: field validation messages and GraphQL errors.
- `app/lib/backend/laravel.ts`: every Laravel rule the frontend needs (Sanctum CSRF, Lighthouse errors).
- `app/test/`: the MSW test network (`server.ts`, default `handlers.ts`) and outcome builders (`responses.ts`).

Queries retry bounded transient failures; mutations are not automatically retried except
for the transport's single CSRF-expiry recovery. Authentication redirects are application
decisions: add them after your login and maintenance routes exist.

React Router framework builds support SSR or SPA. For SSR, `pnpm start` runs the generated
server. `app/sessions.server.ts` reads `SESSION_SECRET` at runtime when you opt into sessions.
The session cookie holds only the backend token, for `SESSION_MAX_AGE_MINUTES` (match the token's
lifetime). Fetch the viewer when a loader needs roles or names. `.env.example` shows how to rotate
the secret without signing everyone out.
Do not put session secrets in `VITE_*` variables, and create authenticated clients/caches per
server request. Browser cookies are not automatically forwarded by Node fetch.

For migration instructions and the maintained stack matrix, see the scaffolder's
`docs/upgrade-guide.md` and `docs/stack.md`.

## Feature conventions

Keep a screen's GraphQL operations, schema, mutation hooks, filters and editor close to that
feature. Use shared `app/hooks/` and `app/lib/` when multiple features consume them. React Router
file routes can use a folder containing `route.tsx` and support files; TanStack Router helper files
under `app/routes/` must use a `-` prefix so they are not discovered as routes. Cross-router
examples live in `app/features/` outside route discovery.

The project demo reads filtered pages through `projectListOptions`, passes the AbortSignal,
keeps previous data while paging, and invalidates only `projectKeys.lists()` after writes.
Replace `createProjectStore` calls with typed GraphQL requests when connecting your backend;
the local demonstration changes reset on reload. Match your API pagination shape explicitly
(`items/total` and Lighthouse `data/paginator_info` both exist in the team's projects).

Do not edit generated documents or enable Oxfmt embedded-language formatting: changing a tagged
operation's string without regenerating its lookup map breaks document inference. Codegen maps
`Date` and `DateTime` to strings and `Upload` to `File | Blob`; declare other custom scalars
explicitly. Check enum, fragment-masking and schema-type requirements when migrating an app.

## Quality and deployment

The generated GitHub Actions workflow installs with a frozen lockfile, checks lint/formatting,
runs the shipped tests and builds (including typecheck). Commit the initial lockfile before
running CI. It consumes committed operation types and does not require a live schema server.

For SPA deployment, publish `dist/` (Vite routers) or `build/client/` (React Router framework SPA)
through your static host/reverse proxy. Serve existing assets normally and fall back to
`index.html` for application routes. `pnpm preview` is for local verification, not production.
For framework SSR, deploy `build/client/`, `build/server/`, package metadata and runtime
dependencies, then run `pnpm start` behind your reverse proxy/process supervisor. Set server
environment variables at runtime and browser-visible `VITE_*` values at build time.

`package.json#arsiStarter` records the scaffold version and selected options. Preserve it when
upgrading and keep an application-specific migration record; it does not automatically update
your app or claim that local modifications still match that version.
