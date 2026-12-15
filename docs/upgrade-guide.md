# Upgrade an existing frontend

Use this repository as a working comparison, not a directory to copy wholesale over an app.
Choose the same router and UI, generate a sibling reference, and migrate one boundary at a time.
No existing projects under `~/Projects` are modified by this scaffolder.

```bash
node bin/cli.js upgrade-reference --routing rr-fs-graphql-rq --ui shadcn-tailwind --render-mode ssr --skip-git --yes
```

For a Mantine SPA like `cms-vanglaini-v3`, use `--routing tanstack-router --ui mantine`.
For older React Router SPAs, use `--routing basic-spa`.

## 1. Replace the buggy transport first

Copy `templates/base/app/lib/graphql-client.ts`, `client-error.ts`, `upload-with-progress.ts`, their
colocated test suites, `base-url.ts` and the backend adapter `app/lib/backend/laravel.ts` with its test. The adapter holds every Laravel rule the
frontend needs: Sanctum's CSRF cookie URL, header and 419 refresh, and Lighthouse's session-expired
and validation shapes. The transport imports only `base-url.ts` and the adapter; it does not depend
on the old cookie extractor, Mantine, Sonner, route guards, or application-specific utilities. Install
`graphql`, `@graphql-typed-document-node/core` and Vitest as devDependencies from the base manifest,
and remove `graphql-request` (see "Replace graphql-request" below).

Configure both URLs explicitly. The old starter ignored `VITE_BASE_GRAPHQL_URL` and appended
`/arsi` to the backend root. The new client uses the configured URL and otherwise defaults to
`/graphql`. An existing `/arsi` backend must therefore set:

```dotenv
VITE_BASE_URL=https://api.example.com
VITE_BASE_GRAPHQL_URL=https://api.example.com/arsi
```

Existing callers remain valid:

```ts
const client = await graphqlClient({ token })
const result = await client.request({ document: UpdateProfileDocument, variables })
```

New browser call sites can use the smaller helper and forward cancellation:

```ts
useQuery({
  queryKey: ['viewer'],
  queryFn: ({ signal }) => graphqlRequest({ document: ViewerDocument, signal }),
})
```

Variables are required only for operations with required inputs. File, Blob and FileList values
can appear in nested objects or arrays. Containers are copied before extraction, repeated file
objects share one upload part, and the caller's form values survive failed requests and retries.
The multipart body orders `operations`, `map`, then file fields. Do not set a multipart Content-Type
yourself; the browser must add its boundary.

HTTP/GraphQL failures and malformed response envelopes raise `ClientError`. A request that gets no
response (offline, DNS, CORS) raises `NetworkError`, with the browser's `TypeError` as its `cause`;
aborts keep their original `AbortError`. HTTP 419 refreshes Sanctum once and retries once with fresh
headers. Refresh failures propagate instead of disappearing. `data: null` is an explicit server
result, while missing/malformed `data` is rejected. Typed documents do not validate domain data at
runtime; use Zod where that boundary needs runtime checks.

```bash
pnpm exec vitest run app/lib/graphql-client.test.ts
pnpm typecheck
```

Delete `extract-xsrf-from-cookie.ts` (or `extract-xsrf-token-from-cookie.ts`). The client reads
and decodes `XSRF-TOKEN` on every request, so hand-built `fetch` calls that read the cookie, usually
file uploads (editor image uploads, gallery photos, chat attachments), should send their GraphQL
upload mutation through the client instead. If a call truly can't use the client, import
`readXsrfToken` and `XSRF_HEADER` from `app/lib/backend/laravel.ts`; don't keep a second reader.

Check nested upload resubmission, HTTP 422/503, session expiry, logout/login, and abandoned queries
against your actual backend before releasing. The shipped test suite covers the transport contract;
it cannot establish your server's cookie/CORS/session configuration.

### Replace graphql-request

Since 3.1.0 the client sends requests with plain `fetch` and graphql-request is gone. graphql-request
held `graphql` on 16 (it declares `graphql: 14 - 16`, and its successor Graffle has no stable
release), and its `ClientError.message` contained the request variables and the response body, which
apps then showed to users.

1. **Codegen documents become typed strings.** In `codegen.ts`, add `documentMode: 'string'` to the
   client preset's `config`, then run codegen. Documents become `TypedDocumentString` values: the
   query text with the same result and variable types. `graphql()` calls and `graphqlRequest` call
   sites don't change. The client sends `document.toString()`, so `graphql` leaves the browser
   bundle and moves to devDependencies (codegen and tests still use it). A test that inspects a
   document parses it first: `getOperationAST(parse(String(ViewerDocument)))`. MSW 3 handlers take
   the string documents unchanged, response types included. Passing an old parsed document
   (`TypedDocumentNode`) to the client is a type error.
2. **`ClientError` moves to `~/lib/client-error`.** Swap every
   `import { ClientError } from 'graphql-request'`. The fields are unchanged (`response.status`,
   `response.errors`, `response.body`, `response.data`, `response.headers`, `request.query`,
   `request.variables`). Only `message` changes: it is the first GraphQL error's message or
   `GraphQL request failed (HTTP <status>)`, never the variables or the body. Code that showed
   `error.message` for transport failures should use `parseGraphqlErrors`.
3. **Retries.** `shouldRetryQuery` retries `NetworkError` and 5xx `ClientError`s without GraphQL
   errors. It no longer retries every `TypeError`, so a bug in a `queryFn` or `select` fails at once.
4. **Optional upload progress.** Pass `onUploadProgress: ({ loaded, total, percentage }) => ...` to
   `graphqlRequest` for a request with files. That upload then goes through `XMLHttpRequest` (the
   only browser API with upload progress) with the same headers, CSRF retry, abort and
   `ClientError`. The module loads on first use, so apps that never pass the option don't bundle it.
   Replace any hand-written XHR upload (web-bumro) with this option.

How much each app changes depends on how it uses graphql-request today:

- **Starter-style wrapper** (`lib/graphql-client.ts` with its own `graphqlRequest`, pages never import
  graphql-request): copy the files above, switch codegen, swap the `ClientError` imports.
- **Raw client passed to pages** (`client.request(DOC, vars)` with positional arguments, often with
  uploads in `requestMiddleware`): keep a thin wrapper with that `.request(document, variables)`
  shape that calls `graphqlRequest`, so page call sites stay as they are, and delete the middleware.
  Convert pages to `graphqlRequest` with `signal` when they're next touched.
- **Only imports `ClientError`**: find where its requests are sent first, then swap the import.

Then check the app's codegen accepts `graphql` 17 (`@graphql-codegen/cli` 8 and `client-preset` 7 do)
before moving `graphql` to 17.

### Apps that already use MSW 2

The starter's tests use MSW 3 (`app/test/server.ts`, `handlers.ts`, `responses.ts`). Moving from
MSW 2 changes three things:

- Imports move to entrypoints: `http` and `HttpResponse` from `msw/http`, `graphql` from
  `msw/graphql`. `setupServer` stays in `msw/node`.
- GraphQL handlers hang off a link: `graphql.link(url).query(Document, resolver)` replaces
  `graphql.query(...)`. Pass the codegen document, not the operation name, so responses are typed.
- `onUnhandledRequest` is now `onUnhandledFrame`, and calling `listen()` twice throws.

Replace `stubFetch` tests the same way: answer in `handlers.ts` once, override per test with
`server.use(api.query(Document, () => sessionExpired()))`, and drop `isOperation` branches.

### SSR authentication

Create a client per request. For bearer-token sessions:

```ts
const client = createGraphqlClient({
  endpoint: process.env.GRAPHQL_URL,
  token: session.get('token'),
})
return client.request({ document: ViewerDocument, signal: request.signal })
```

The factory also accepts custom `headers`, `csrfUrl`, `fetch` and `getCookie`. In Node,
`credentials: 'include'` does not implement a cookie jar. Cookie-authenticated SSR needs a
request-scoped adapter that forwards Cookie headers, tracks refreshed cookies and propagates
Set-Cookie to the browser. Supplying `getCookie` alone only provides the XSRF header. Do not use
a global cookie jar, mutate a shared client's token, or assume browser CSRF recovery covers SSR.

Keep only the token in the session cookie (3.1.0 dropped `role` from `SessionData`). The cookie
is signed, not encrypted, and a copied role stays stale after the backend changes it: fetch the
viewer with the token, as above, wherever a loader read `session.get('role')`. Set
`SESSION_MAX_AGE_MINUTES` to the token's lifetime (Sanctum's `expiration`; the default is seven
days). To rotate `SESSION_SECRET` without signing everyone out, move the old value to
`SESSION_PREVIOUS_SECRET`, set a new secret, and clear the old one after one max age.

## 2. Align cache and error behavior

Compare `app/lib/query-client.ts` and `parse-graphql-errors.ts`. Use `createQueryClient()` per
app/server request. Retry only bounded transient query failures; do not globally retry mutations.
Attach your authentication/maintenance policy through QueryCache/MutationCache callbacks after
confirming the target routes exist. GraphQL authentication can arrive as HTTP 200 with errors;
do not decide whether to retry or redirect solely from HTTP status.

Clear user-scoped caches on logout or identity changes. Use key factories and targeted
invalidation ([Adopt query-key factories](#adopt-query-key-factories), section 6). The included
`viewerQueryOptions()` (`app/lib/viewer-queries.ts`) forwards AbortSignal and shows typed results.
The table's local Query example does not substitute for testing your real query/mutation flows.

To see the cache while developing, copy `app/components/query-devtools.tsx` and mount
`<QueryDevtools />` inside `QueryClientProvider`. It loads `@tanstack/react-query-devtools` only
under `import.meta.env.DEV`. Don't import the package directly in an SSR app: the server build
keeps the import, and a production install without devDependencies then fails at startup.
`parseCurrency` and `formatIndianNumber` now reuse their `Intl.NumberFormat`. Copy the cached
version if a table calls them per cell.

## 3. Replace lint and formatting tooling

Use the generated `.oxlintrc.json`, `.oxfmtrc.json`, scripts and lint-staged configuration.
Run [Adopt query-key factories](#adopt-query-key-factories) and [Audit effects](#audit-effects)
(section 6) before copying `.oxlintrc.json`: it turns inline query keys and three effect rules into
errors, and most older apps have hits for all of them.
Remove ESLint, Antfu, Prettier and their plugins/configs after checking which existing rules matter.
Oxlint has native React, TypeScript and accessibility rules; this baseline does not load ESLint
plugins through the JavaScript bridge. Oxfmt sorts imports and, for Tailwind paths, `cn`/`cva` classes.

Install `oxlint` (1.92.0 or newer) and `tsrs` for type-aware linting. Keep formatting and linting
separate: `format` writes with Oxfmt, `lint:fix` applies Oxlint fixes, `format:check` and `lint`
are read-only checks. Generated code and build output are excluded explicitly.

Update `.husky/pre-commit` to invoke the local lint-staged executable and `.husky/commit-msg` to
invoke local commitlint. Do not run `husky init` afterward: it can overwrite the hook and prepare
configuration. Existing hook policies can be retained while replacing their lint commands.

### Move from pnpm 10 to pnpm 12

Starter 3.0.0 pins pnpm 12. Existing projects pinned to `pnpm@10.x` keep working: pnpm 12 hands
off to the version in `packageManager`. Move each project deliberately, as its own commit:

1. **Upgrade the machine's pnpm once.** pnpm 12's binaries are published as
   `@pnpm/exe.<platform>`, which pnpm 10's self-updater does not know about, so updating from
   pnpm 10 fails with `ERR_PNPM_NO_MATCHING_VERSION`. Run
   `npx -y pnpm@12.29.0 self-update 12.29.0`. Use the npm `latest` tag (`npm view pnpm
   dist-tags`); new releases sit on `next-12` before they are promoted.
2. **Pin the version.** Set `"packageManager": "pnpm@12.29.0"` (or the current `latest`).
3. **Move settings.** pnpm 11+ reads `.npmrc` only for registry and auth, and ignores the
   `"pnpm"` field in `package.json`. Move any other `.npmrc` keys (`node-linker`,
   `shamefully-hoist`, ...) and every `package.json#pnpm` key into `pnpm-workspace.yaml`. Unknown
   keys there fail the install while a version is pinned, so check spelling.
4. **Replace build-script lists.** `onlyBuiltDependencies`, `neverBuiltDependencies` and
   `ignoredBuiltDependencies` are gone. List packages in `allowBuilds` in `pnpm-workspace.yaml`
   with `true` (run its install script) or `false` (skip it). Unlisted packages with install
   scripts now fail the install instead of warning, so read the install output.
5. **Expect the one-day release delay.** Installs skip versions published less than a day ago
   (`minimumReleaseAge`). If a range can only be met by such a version, pnpm writes a
   `minimumReleaseAgeExclude` list into `pnpm-workspace.yaml`. Don't commit that list: lower the
   range or wait a day and reinstall.
6. **Update CI and deploy scripts.** Use `pnpm/action-setup@v6` or newer. Replace
   `--frozen-lockfile false` with `--no-frozen-lockfile`. pnpm needs Node 22+, and
   `COREPACK_ENABLE_STRICT` is no longer honoured. Check Dockerfiles and server scripts that
   install a pinned pnpm (`corepack prepare`, `npm i -g pnpm@10`).
7. **Reinstall and verify.** Run `pnpm install` and commit `pnpm-lock.yaml`; the format stays v9,
   but the first install may re-key some peer entries. Then run the usual checks from section 8.

### Move from tsgolint to tsrs

Starter 3.0.2 replaces `oxlint-tsgolint` with `tsrs`, the Rust port of the TypeScript 7.1 checker,
as Oxlint's type-aware backend. Both run the same rules with the same options. Oxlint 1.92.0 and
newer uses `tsrs` automatically when it is installed, so `.oxlintrc.json` keeps
`"options": { "typeAware": true }` and needs no other change. tsrs is still a release candidate
(`7.1.0-rc.4`); tsgolint remains supported if you need to go back.

1. **Record a baseline.** `pnpm lint > /tmp/before.txt`.
2. **Swap the packages.** `pnpm remove oxlint-tsgolint && pnpm add -D tsrs@^7.1.0-rc.4
   oxlint@^1.97.0`. pnpm saves a prerelease as an exact pin whatever range you give it, so then
   run `pnpm pkg set devDependencies.tsrs='^7.1.0-rc.4' && pnpm install` to get the caret range
   (it picks up 7.1.0 stable when that ships). Projects that pin exact versions skip that and
   keep `7.1.0-rc.4` with `oxlint@1.97.0`. tsrs has no install scripts, so no `allowBuilds`
   entry is needed.
3. **Check only one backend is installed.** `ls node_modules/.bin | grep -E 'tsrs|tsgolint'`
   lists `tsrs` and `tsrs-lint`, never `tsgolint`. With both installed you can't tell which ran.
4. **Prove type-aware rules run.** Lint a throwaway file with a floating promise:

   ```bash
   printf 'async function f(){return 1}\nexport function g(){ f() }\n' > app/__tsrs_check.ts
   pnpm exec oxlint --type-aware -A all -D typescript/no-floating-promises app/__tsrs_check.ts
   rm app/__tsrs_check.ts
   ```

   Expect exactly one `typescript(no-floating-promises)` error. A `Failed to find ... executable`
   message instead means no backend is installed (Oxlint exits 1; it does not skip the rules).

5. **Compare lint output.** Run `pnpm lint` against the baseline. New findings usually come from
   the Oxlint upgrade, not tsrs: fix them rather than turning the rule off globally.
6. **Verify and commit.** Run `typecheck` and `build`, then commit `package.json`,
   `pnpm-lock.yaml` and any agent docs that mention tsgolint.

To roll back: `pnpm remove tsrs && pnpm add -D oxlint-tsgolint@^7.0.2009`.

### Move from Node 24 to Node 26

Starter 3.0.0 targets Node 26 (Active LTS since October 2026). Node 24 is in maintenance. Move a
project at its next maintenance, ideally in the same pass as pnpm 12:

1. **Pin the runtime.** Write `26.15.0` to `.node-version` (see the next section if the app still
   pins Node with Volta), then set `"engines": { "node": ">=26.15.0" }` and `@types/node` to `^26`.
2. **CI.** Point `actions/setup-node` at the same file: `node-version-file: .node-version`.
3. **Servers first for SSR.** An SSR app runs on the server's Node. Install Node 26 on the host
   (and in any Dockerfile `FROM node:26-...`) before deploying a build that requires it, and
   restart the PM2/Supervisor process so it picks up the new binary.
4. **Reinstall.** Delete `node_modules` and run `pnpm install`, so native packages rebuild for
   the new Node ABI.
5. **Verify.** Run the checks from section 8. Check the Node 26 release notes for APIs your
   own server code uses; the starter's code needed no changes.

### Move from Volta to `.node-version`

Volta has been unmaintained since November 2025. Starter 3.0.4 pins Node in a `.node-version` file
holding one full version (`26.15.0`, not `26` or `lts/*`). mise, fnm and `actions/setup-node` all
read it, so laptops, CI and servers run the same patch.

**Per app**

1. Write the version to `.node-version` and delete the `volta` field from `package.json`.
2. Keep `engines.node`'s minimum equal to it (`>=26.15.0`).
3. In every workflow, replace `node-version: ...` (or `node-version-file: package.json`, which
   read the Volta field) with `node-version-file: .node-version`.
4. If a Dockerfile builds or runs the app, pin the same version in its image tag
   (`FROM node:26.15.0-alpine`).

**Per machine (once)**

1. Install mise (`curl -fsSL https://mise.run/zsh | sh`, or `bash`), then open a new shell.
2. Turn on idiomatic version files, which mise leaves off by default:
   `mise settings add idiomatic_version_file_enable_tools node`. Without this, mise ignores
   `.node-version`.
3. Set a global Node for folders without a pin: `mise use -g node@26.15.0`.
4. List Volta's global tools (`volta list all`) and reinstall the ones still in use as their own
   mise tools, so they survive Node upgrades: `mise use -g npm:<package>`.
5. Only then remove Volta's lines from the shell profile, open a new shell, check `which node`
   points into mise, and delete `~/.volta`.

mise does not read `package.json#volta`. An app that has not moved yet runs on the global Node, so
give an older app a `.node-version` before working on it.

**Per server** (SSR apps, and any host that builds on the server)

The app runs on whatever Node the process manager starts, not on the version CI built with. Move
each server user once, at the first deploy of an app that has `.node-version`:

1. Run `pm2 list` (or read the Supervisor/systemd units) first: every app under that user moves
   together.
2. Install mise for that user and `mise use -g node@<.node-version>`; for a host that builds on the
   server, enable idiomatic version files and run `mise install` in the app folder instead.
3. Reinstall pm2 under mise (`npm install -g pm2`), start the apps, `pm2 save`, and run
   `pm2 startup` again so the boot service no longer points at `~/.volta`. For Supervisor or
   systemd, change any `~/.volta` path in `command`/`ExecStart`/`PATH`, then reload.
4. Change deploy workflows and scripts that call `~/.volta/bin/...` to
   `~/.local/share/mise/shims/...`.
5. Remove Volta from the user once nothing under it uses Volta.

## 4. Adopt stable TypeScript 7 and Vite 8

Update Node first, then copy the matching routing config. Use stable `typescript@^7.0.2` and `tsc`.
Remove `@typescript/native-preview`/old `tsgo` scripts, `baseUrl`, `ignoreDeprecations`, and old
compiler language-service plugin configuration. Paths are relative: `"~/*": ["./app/*"]`.
Keep Vite's `resolve.tsconfigPaths: true` so runtime and TypeScript resolve the same aliases.

TypeScript 7.0 has no legacy compiler API. This starter's selected codegen and route generation
work without a compatibility alias. If an older tool imports that API, either upgrade it or use
Microsoft's documented side-by-side setup:

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

That retains the old API under the import name the tool expects, while `tsc` comes from TypeScript 7.
Treat this as a transition for the older app, not a requirement of new scaffolds. See
[Microsoft's release notes](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/).

Vite 8/plugin-react 6 no longer accepts the old inline Babel configuration. Compare the routing
Vite file: SPA uses `react()` plus `babel({ presets: [reactCompilerPreset()] })`; framework mode
uses `reactRouter()` with the same compiler preset. Use the tested stable Babel dependencies.

## 5. Upgrade the existing router family

React Router apps should upgrade to the latest 7.x, adopt the relevant future flags, then move
to 8.x. Follow the [official v7-to-v8 guide](https://reactrouter.com/upgrading/v7). Do not convert
an existing app to TanStack solely to fix its transport or tooling. Explicit routes and file routes
remain separate supported choices. Framework `typecheck` generates route types before `tsc`.

Keep `.server.ts` boundaries for sessions and read secrets from unprefixed server environment
variables. Compare `sessions.server.ts`, which creates storage lazily and requires a secret only
when server sessions are used. The helper export also changes. Replace old direct imports from `sessions.ts` with a server-only factory call:

```ts
// Before
import { getSession, commitSession, destroySession } from '~/sessions'
// After: inside a server loader/action or other server-only module
import { createSessionStorage } from '~/sessions.server'
const { getSession, commitSession, destroySession } = createSessionStorage()
```

Rename `VITE_SESSION_SECRET` to `SESSION_SECRET` and `VITE_SESSION_COOKIE_NAME` to
`SESSION_COOKIE_NAME` in the server environment. Preserve their existing values during the
migration: changing the signing secret or falling back to the new `arsi_session` cookie name
invalidates existing sessions. The new helper does not convert your session payload format.

For TanStack, compare `main.tsx`, `routes/__root.tsx`, `tsr.config.json` and the Vite plugin. Pass
the query client through typed router context, generate the route tree before checking types, and
move URL state to the route's `validateSearch` (drop nuqs). Mount UI providers outside the router so pending/error/not-found
screens have their providers. React Router framework uses its Layout to cover error screens too.

## 6. Upgrade UI and common data patterns

Mantine packages must be upgraded together. Follow Mantine's migration notes for the installed
major, compare the theme/provider and PostCSS setup, and load core styles before package styles.
The example uses Mantine Form plus Zod validation, modals and notifications.

Shadcn uses `components.json` style `base-nova` and `@base-ui/react`. Replacing Radix dependencies
alone is insufficient: Base UI uses `render` composition instead of Radix `asChild`, and wrappers
have different trigger, positioning, event and state APIs. Compare complete components and call
sites. Re-test dialog focus return/Escape, tooltips, popovers, sidebar controls and calendars.
Button and sidebar are directories with barrel exports, so `~/components/ui/button` imports remain valid.

Shadcn apps that send dates to GraphQL should replace `parseDateForGraphQL` with
`formatDateForGraphql` (Lighthouse `Date`) or `formatDateTimeForGraphql` (`DateTime`). The old
helper read `'2026-03-01'` as UTC midnight, so users west of UTC sent the previous day, and users
east of UTC sent a time other than midnight. The new helpers read a date-only string as the user's local
calendar day and throw `Invalid date: "…"` on bad input. The old name stays as a deprecated alias
that now uses the corrected date-time behavior. `AppCalendar` shows a malformed `date` as empty
instead of crashing.

Pin agent tooling. Replace `@latest` in `.mcp.json` and `.codex/config.toml` with
`npx --no-install <package>`, and add that package to devDependencies at an exact version
(`shadcn` for shadcn apps, `@mantine/mcp-server` matching `@mantine/core` for Mantine apps). In
`AGENTS.md`, use `npx @tanstack/intent@<version>` instead of `@latest`.

Base helpers changed in 3.1.0:

- `useBoolean().toggle(false)` now sets false. It used to flip, so a dialog's
  `onOpenChange(false)` could reopen it. The hook is also a named export.
- `clearIdentity(queryClient)` (`app/lib/clear-identity.ts`) cancels requests in flight and empties
  the cache. Call it on sign-out and when the session ends, so the next user on a shared device
  never sees the previous user's data.
- `base-url.ts` throws in a production build served from anywhere but localhost when
  `VITE_BASE_URL` is missing, instead of quietly calling `http://localhost:8000`. Set the
  variable in every deploy environment before upgrading.
- The `no-inline-query-key` lint rule now also catches `['x'] as const` and `satisfies`.

The shared table uses TanStack Table 9's `useTable`/`table.FlexRender` and reactive data model.
Use the [v9 migration guide](https://tanstack.com/table/latest/docs/framework/react/guide/migrating)
for existing `useReactTable` apps. The `q` filter is URL state (TanStack `validateSearch`, or nuqs on React Router); query data stays in Query.
Avoid copying domain-specific state stores or rich-text/payment/media integrations into the baseline.

### Adopt query-key factories

The generated `.oxlintrc.json` loads two Oxlint JS plugins: `@tanstack/eslint-plugin-query`
(`exhaustive-deps`, `prefer-query-options`) and the local `lint/query-keys.js`
(`no-inline-query-key`). Together they reject an array literal as a query key outside
`*-queries.ts` / `*-keys.ts`. Move existing apps over before copying the config:

1. List the inline keys:
   `grep -rnE "queryKey:\s*\[" app --include='*.ts' --include='*.tsx' | grep -vE -- '-(queries|keys)\.ts:'`.
   Use `src` instead of `app` if the app hasn't moved its code yet.
2. Per feature, write `<feature>-queries.ts` with a key factory (`all`, `lists()`, `list(filters)`,
   `details()`, `detail(id)`) and `queryOptions` builders; compare
   `app/features/projects/project-queries.ts`. Then replace the call sites
   (`useQuery(xDetailOptions(id))`) and the invalidations (`xKeys.lists()`, `xKeys.detail(id)`).
3. Copy `lint/query-keys.js`, add `@tanstack/eslint-plugin-query` to devDependencies, and copy
   the `jsPlugins` entry and the three rules from `.oxlintrc.json`.
4. Expect two install side effects: pnpm warns about an unmet `typescript` peer from
   `@typescript-eslint/*` (the plugin runs fine on TypeScript 7), and `eslint` is installed as the
   plugin's peer. Nothing runs ESLint; don't add an ESLint config. Yarn doesn't install peers, so
   in a Yarn app also add `eslint` (`^10.17.0`) to devDependencies; without it Oxlint fails with
   `Cannot find module 'eslint'`.
5. `pnpm lint` passes with no rule disabled.

Oxlint JS plugins are alpha. If an Oxlint upgrade breaks them, check the Oxlint changelog before
removing the `jsPlugins` entries; the grep in step 1 is the fallback check.

### Audit effects

The generated `.oxlintrc.json` makes `react/set-state-in-effect`,
`react/no-deriving-state-in-effects` and `react/exhaustive-deps` errors. An older app usually has
hits for all three, so audit before copying the config:

1. List what the new config will reject:
   `pnpm exec oxlint --react-plugin -A all -D react/set-state-in-effect -D react/no-deriving-state-in-effects -D react/exhaustive-deps app`.
   Use `src` instead of `app` if the app hasn't moved its code yet. Without `--react-plugin`, some
   of these rules don't run.
2. Sort each hit and replace the effect:
   - a value derived from props or state: compute it during render;
   - a fetch: a route loader or TanStack Query;
   - a reaction to a user action: the event handler;
   - a state reset: a `key` on the component;
   - form watching: `useWatch` to render values (React Hook Form) or `form.useWatchValue` (Mantine
     Form), and `form.watch` for Mantine side effects. React Hook Form's `subscribe` still runs
     inside an effect that returns its unsubscribe;
   - an external store: `useSyncExternalStore`;
   - a real sync with something outside React: keep the effect and fix its dependencies.
3. Before removing an effect that moves focus or scroll, or that starts a payment script or a media
   player, add a component test for that behavior. Those run at a different moment once the
   effect is gone.
4. Fix `exhaustive-deps` by moving the value into the effect or making it stable. Adding an object
   or inline function that changes every render re-runs the effect on every render.
5. Copy the config. `pnpm lint` passes with no rule disabled.

## 7. Add tests to an existing app

Write tests before refactoring: they pin today's behavior, so the transport, query-key and effect
changes above can be checked against it. Add them in this order; each step is useful on its own.

### Copy the harness

Generate a sibling reference with the app's routing and UI (see the top of this guide), then copy:

| From                                                    | Files                                                                                                                                      |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Base (every app)                                        | `vitest.config.ts`, `app/test/` except `render.tsx` and `test-providers.tsx`, `playwright.config.ts`, `e2e/fixtures.ts`, `e2e/fake-api.ts` |
| Routing layer (`templates/features/routing/<routing>/`) | `app/test/render.tsx`                                                                                                                      |
| UI layer (`templates/features/ui/<ui>/`)                | `app/test/test-providers.tsx`                                                                                                              |
| Base CI and hooks                                       | `.github/workflows/ci.yml`, `.github/workflows/e2e.yml`, `.husky/pre-push`                                                                 |

Routing is `basic-spa`, `rr-graphql-rq`, `rr-fs-graphql-rq` or `tanstack-router`; UI is `mantine`,
`shadcn-tailwind` or `tailwind`. Add the `test`, `test:coverage` and `test:e2e` scripts and the test
dev dependencies from the base `package.json`: Vitest and `@vitest/coverage-v8`, jsdom, the four
`@testing-library/*` packages, `msw` and `@playwright/test`. Add `e2e` and `playwright.config.ts`
to `tsconfig.json`'s `include`. If the app's providers differ from the reference (extra contexts,
a toast store), add them to `test-providers.tsx` and reset their state in `resetUiState`.

Then put the queries most screens send (the viewer, settings, notification counts) in
`app/test/handlers.ts`, answered with typed documents. Run `pnpm test:coverage` once and keep the
summary: it is the before figure for the upgrade record.

### Transport and backend rules

Copying the transport (section 1) brings `graphql-client.test.ts` and
`app/lib/backend/laravel.test.ts`. They are the only tests that should name Sanctum, Lighthouse,
419 or `Unauthenticated.`; everything below uses the builders in `app/test/responses.ts`.

### What to test first

Start with what costs the most when it breaks. For each item, copy the shape of the named starter
test:

1. **Session expiry and the auth guard.** An expired session (`sessionExpired()`) sends the user
   to sign-in; `forbidden()` and `serverError()` don't sign them out. Model:
   `app/lib/viewer-queries.test.tsx`.
2. **Critical forms.** A valid submit, field errors shown before submit, and the server's
   `validationError({ 'input.email': 'Taken' })` and `graphqlError(...)` shown on the form. Model:
   `app/components/starter-screen.test.tsx` (UI layer) for the form, `viewer-queries.test.tsx` for
   the server answer.
3. **Payment return pages.** Each status the payment provider can send back (paid, failed,
   cancelled, unknown) renders the right message and doesn't double-submit. Open the page with
   `renderWithProviders(<Page />, { initialPath: '/payment/return?status=failed' })`.
4. **Filtered lists.** The filter is written to the URL and the page resets to 1. Model:
   `app/components/data-example.test.tsx` (`searchParams()`).
5. **Pure logic.** Money, dates, price and invoice math, formatters, Zod schemas, search parsers
   and key factories (each key includes every filter). Plain `*.test.ts` files; models:
   `app/lib/parse-currency.test.ts`, `app/features/projects/project-queries.test.ts`.

A server answer for one test:

```tsx
server.use(api.mutation(UpdateProfileDocument, () => validationError({ name: 'Too short' })))
```

### End-to-end journeys

`e2e/home.spec.ts` shows the pattern. Register what a journey needs with `api.handle(name, ...)`,
call `api.signIn()` for a signed-in start and `api.expireSession()` to test expiry. Cover sign-in,
session expiry and the app's two or three core journeys, including payment return pages. Delete
`e2e/fake-api.spec.ts` once your journeys cover sign-in and expiry.

Run them before each deploy, either with `pnpm test:e2e` locally or with the manual workflow
(`gh workflow run e2e.yml`, or Actions, then "Run workflow"). It never runs on push, so it costs no
Actions minutes unless started.

Each Playwright minor needs its own browser build. After bumping `@playwright/test` (3.0.4 moves to
1.66), run `pnpm exec playwright install chromium` once; otherwise every test fails with
`Executable doesn't exist` before it starts. The `e2e.yml` workflow installs it on each run.

### CI and coverage

`ci.yml` runs `test:coverage` instead of `test`: the summary appears in the log, and no percentage
fails the build. It runs on pushes to `dev`, `main`, `master`, `staging` and `production` and on pull
requests, skips docs-only changes, and cancels a run that a newer push supersedes. `pre-push` runs
`pnpm test` before anything reaches GitHub. Record the coverage summary before and after in the
upgrade record.

If the account's Actions minutes still run out, the options are a self-hosted runner (private
repositories only: a public repository's pull requests could run code on your machine) or making
the repository public, which makes its Actions minutes free.

Harden each workflow as the template does: `permissions: contents: read` at the top,
`persist-credentials: false` on `actions/checkout` (the token is not left in `.git/config` for
later steps), and third-party actions such as `pnpm/action-setup` pinned to a full commit SHA with
the version in a comment. A moved tag then cannot change what runs.

## 8. Verify and keep an upgrade record

### Portfolio compatibility checklist

- **Source layout:** new scaffolds use `app/` and `~/`; existing Mantine apps often use `src/`
  with `#/` or `@lib/` aliases. Map imports and codegen/router globs deliberately; moving an
  existing application's entire source tree is not required to adopt the transport.
- **GraphQL authoring:** both `.graphql` and tagged `.ts`/`.tsx` operations are discovered,
  excluding `app/gql/`. Preserve Oxfmt `embeddedLanguageFormatting: 'off'` and regenerate
  after operation edits. The new-project local schema is a fixture; configure your real schema.
- **Codegen contracts:** retain each app's scalar mappings (including `Date`), fragment masking
  and unmask helper name. Apps using runtime enum members may require `enumType: 'native'`.
  Apps importing raw schema object types may need a separate `typescript` plugin output,
  as in AICS Library; operation types are not interchangeable with full schema types.
- **Apollo/forms:** Query is the new-project data default. Forms use Mantine Form in Mantine apps
  and React Hook Form with `zodResolver` in shadcn apps, so existing RHF code in shadcn apps carries
  over. Existing Apollo normalized-cache updates, and RHF controllers in Mantine apps, need
  deliberate migrations; changing dependency names is not an equivalent implementation.
- **Transport extensions:** Bumro's client accepts `onUploadProgress`; this base fetch transport
  does not. Keep or port its browser upload adapter, with cancellation and retry regressions,
  before replacing it. Also preserve custom headers, endpoint paths (`/arsi` versus `/graphql`),
  and any backend-specific error extensions your application consumes.
- **UI wrappers:** empty dates now remain empty. `AppCalendar` accepts optional inclusive
  `minDate`/`maxDate`; specify historical bounds explicitly where needed. Navigation pagination
  uses anchors; callback pagination uses buttons. Currency precision now rounds to exactly the
  requested number of decimals, so recheck displays that previously passed zero.

### Application error policy

Keep route guards and user-facing behavior at the application boundary. Classify authentication
separately from authorization: an expired session can require sign-in, while missing permission
must not cause a login loop. Lighthouse may encode both in HTTP-200 GraphQL errors, and a
current-user query may instead return null. QueryCache/MutationCache callbacks can report
maintenance or delegate to a session handler; feature mutation hooks own inline validation and
notifications. Preserve each application's opt-out policy for background requests.

Decide "signed out" with `isAuthenticationError` from `app/lib/auth-error.ts` (it re-exports the
backend adapter's rule): HTTP 401,
Lighthouse's `Unauthenticated.` (HTTP 200), or an `UNAUTHENTICATED` code or `authentication`
category. A 419 that survives the CSRF retry, a 403, a 500, a network failure or an abort is not
an authentication verdict and must not log the user out. Route guards that run outside React
(`clientLoader`, `beforeLoad`) read the cache through `getQueryClient()` from
`app/lib/query-client.ts`, which returns the browser's shared client and a fresh one per
server call. accounts-and-treasury's `requireMe` and `useSessionExpiry` show a guard and a
cache-wide session handler built on both.

Show request failures with `parseGraphqlErrors` (`app/lib/parse-graphql-errors.ts`): validation and
GraphQL messages when the server sent them, otherwise a fixed message for the HTTP status or a
network failure, from `transportErrorMessages` (edit the wording there). It never shows the
response body or the request variables.

Use a route loader/`beforeLoad` to establish authenticated user context before protected content
renders. Clear identity-specific caches on successful identity changes. For cookie-based SSR,
implement the request-scoped forwarding/refresh adapter described above; a browser fetch helper
alone cannot supply it. Do not copy production roles or redirect paths into the shared transport.

### Deployment and provenance

Framework SPA no longer aliases `start` to Vite preview. Keep local `preview`; deploy its
`build/client/` directory with an index fallback. Other SPA templates emit `dist/`. Framework
SSR retains `start` and needs both client/server build output plus production dependencies.
Port your existing PM2/Supervisor/reverse-proxy setup with runtime server environment values;
the generated CI workflow is a quality gate and does not deploy or contain host credentials.

New scaffolds record version/options in `package.json#arsiStarter` and include a package-manager
specific quality workflow. Preserve the original provenance and record the target starter
version, application changes and verification evidence in the application's migration notes.

Run install, codegen against the real schema, lint, format-check, tests, typecheck and production
build. Exercise representative routes, form validation, dialogs, tables, auth transitions and uploads.
For SSR, check hydration and request isolation; for SPA deployment, configure fallback to index.html.
Record package versions, any compatibility aliases, changed APIs and the commands that passed.
Use this reference's matrix and shipped regressions again on the next upgrade.
