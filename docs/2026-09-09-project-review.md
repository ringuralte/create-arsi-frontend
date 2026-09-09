# Project review and proposed modernization

Date: 2026-09-09

Status: historical review. Implementation proceeded after the user clarified the scope to include both router families, stable TypeScript 7, upgraded packages, and an upgrade reference. See `docs/stack.md`, `docs/upgrade-guide.md`, and `docs/superpowers/plans/2026-09-09-reference-stack.md` for the current design and progress.

## Scope and starting state

Reviewed the CLI, template composition, all three routing manifests and GraphQL clients,
UI manifests and provider integration, and the existing uncommitted Base UI migration.
The three routing GraphQL clients are byte-identical. Existing changes to shadcn components,
including the button and sidebar directory splits, predate this review and remain intact.

References inspected:

- `~/Projects/PROJECTS_SUMMARY.md` and `~/Projects/FRONTEND_CONSENSUS.md` for the portfolio and recurring problems.
- `~/Projects/vanglaini/cms-vanglaini-v3`: TanStack Router, Mantine, Oxc configuration, GraphQL transport, query client, provider/error boundaries, and documented transport fixes.
- `~/Projects/bumro/web-bumro`: newer GraphQL transport with request headers and Oxfmt configuration for Tailwind.
- `~/Projects/aics/library-aics`: a smaller Oxlint configuration using Mantine and TanStack Router.
- Frontend package manifests across the portfolio to locate current Oxc and Base UI adoption.

## Findings

### High: uploads mutate the caller and miss nested files

`templates/features/routing/basic-spa/app/lib/graphql-client.ts:134` shallow-copies variables,
then `setNestedValue` writes through shared nested containers. After sending
`{ input: { file } }`, the caller's `input.file` is `null`. Resubmitting the same form data
can silently omit the file. Identical code ships in both framework templates.

`findFiles` at line 52 excludes arrays from recursion. `{ input: [{ file }] }` therefore
takes the ordinary JSON transport instead of multipart. Blob and FileList inputs are also unsupported.

Both failures were reproduced by evaluating the actual TypeScript implementation with
Node's type stripping and a mocked transport. Observed output:

```text
Nested upload mutates caller: true
File inside object array incorrectly uses JSON: true
```

### High: the Tailwind framework combinations contain unresolved imports

Both framework roots import `sonner` and `~/components/ui/tooltip` regardless of UI choice
(`templates/features/routing/rr-graphql-rq/app/root.tsx:21`). The plain Tailwind layer
provides neither dependency nor component. The CLI offers this combination without restriction.

Routing needs to own routing and query context; the selected UI layer needs to own its providers.
This is also necessary to add Mantine without importing shadcn into that output.

### Medium: upload failures lose their useful error shape

The upload path raises a plain `Error` for non-419 HTTP failures at line 201, whereas the
query/mutation cache handlers only recognize `ClientError`. A 503 upload thus skips maintenance
handling, and validation details can be lost. A successful HTTP response containing invalid JSON
or no `data` resolves as a typed `undefined` at line 214.

The reference rewrite fixes these cases. Port its error envelope handling with regression coverage.

### Medium: the UI layer installs the wrong typecheck command for basic SPA

Both UI manifests define `typecheck: react-router typegen && tsc`. UI scripts are merged last,
so basic SPA receives that command even though it does not install `@react-router/dev`.
Manifest composition reproduced this for both UI choices. The command belongs in the routing layer.

Basic SPA also installs TanStack Query but never mounts a QueryClientProvider in `app/main.tsx`.
The advertised React Query integration fails as soon as a generated app uses its hooks.

### Medium: runtime and codegen use different endpoint configuration

Runtime requests hardcode `${baseUrl}/arsi` at lines 90 and 174. Codegen reads
`VITE_BASE_GRAPHQL_URL`. Setting the latter changes schema generation without changing the
endpoint the app calls. The corrected client should use the explicit GraphQL URL and retain
the backend root separately for Sanctum.

### Medium: multipart field order is wrong in both generations of the client

The old client and both inspected newer clients append file parts before `operations` and `map`.
The actual old-client reproduction produced `0, operations, map`. The
[multipart request specification](https://github.com/jaydenseric/graphql-multipart-request-spec#multipart-form-field-structure)
requires operations, map, then files to support streaming servers. Correct this during the port;
copying the newer client unchanged would retain the defect.

### Medium: no working repository quality gate

`pnpm lint` was attempted and failed with `Command "lint" not found`. The root test script is
a deliberate failure placeholder. `prepublishOnly` only prints text; it does not exercise the
generated projects. Template output needs its own lint/typecheck/build checks in addition to CLI tests.

### Additional integration issues to resolve while modernizing

- ESLint packages/scripts live in routing, UI, and base lint-staged configuration. Changing
  a single script to `oxlint` will leave the old toolchain installed and hooks invoking it.
- The CMS reference still declares ESLint and TanStack ESLint plugins; its config loads those
  plugins through Oxlint's JavaScript bridge. It is useful reference code but does not meet
  the requested clean Oxc path unchanged.
- The no-variable conditional type uses `keyof TVariables extends never`, which does not
  match codegen's index-signature representation of empty variables. The reference's
  assignability test handles optional and empty variables more accurately.
- AbortSignal is absent from the old request interface. The new client forwards it to JSON
  and multipart requests, but its CSRF refresh still lacks cancellation and HTTP success checks.
- Framework sessions read `VITE_SESSION_SECRET` from a file without a `.server` boundary.
  Use a server-only module and server environment variable; avoid the client-exposed Vite prefix.
  This review has not demonstrated a deployed secret leak.
- Package manifests repeat React, Vite, TypeScript, and tool versions across unrelated layers.
  UI selection should not implicitly replace the framework's compiler or build-tool version.

## Proposed design

### Choice of approach

1. **Recommended: compose routing, UI, and tooling independently.** Add the CMS-style
   TanStack Router SPA option, Mantine UI, and an Oxc tooling layer. Retain existing routing
   choices. Finish the existing shadcn/Base UI migration and use it for the shadcn choice.
   This fixes current cross-layer failures and avoids duplicate GraphQL implementations.
2. Copy two complete CMS-derived templates. This is initially simpler, but duplicates routing,
   transport, tooling, and future bug fixes between Mantine and shadcn.
3. Replace every existing route/tooling option. This produces fewer combinations but removes
   existing choices despite the request to add a new path.

### Generated project choices

- Routing: current React Router modes plus a proposed TanStack Router file-based SPA.
  TanStack Router is a recommendation inferred from the CMS baseline; user preference is pending.
- UI: Mantine; shadcn + Tailwind backed by Base UI; existing plain Tailwind.
- Tooling: Oxlint + Oxfmt as the new default, with the existing ESLint path available explicitly.
- Retain `app/` and `~/*` aliases for consistent templates and reusable components.
- Oxc outputs have no direct ESLint, Prettier, Antfu, formatting ESLint plugins, or ESLint hooks.
  Use native Oxlint React/TypeScript rules and Oxfmt import sorting, with Tailwind sorting only
  for Tailwind-based UI. Oxlint's native plugin coverage is documented
  [here](https://oxc.rs/docs/guide/usage/linter/plugins).
- Keep Git initialization optional and retain existing hook behavior where selected, changing
  its commands to the selected tools. No unrelated deployment or CMS business features.

### Template boundaries

Base contains genuinely shared app utilities and runtime dependencies. Routing owns entry points,
route generation, build/typecheck commands, and the query provider. UI owns an `AppProviders`
component, styles, UI dependencies, and an appropriate starter screen. Tooling owns lint/format
commands, configuration, and staged-file commands. Compose deterministically and test the output.

Mantine includes its provider/theme, notifications and modals, stylesheet order and PostCSS setup.
Shadcn uses the existing `base-nova` configuration and Base UI wrappers. All root error, pending,
and not-found screens must work within their required providers. Keep routing APIs out of shared
UI primitives so the new TanStack path does not depend on React Router.

### Shared GraphQL transport

Move transport into shared base code and adapt the newer CMS/Bumro implementation. Expose a
typed `graphqlRequest` helper and retain a small `graphqlClient({ token }).request` adapter for
existing usage. Bearer tokens and custom headers must be per client/request, never global mutable
authentication state shared between SSR requests.

Required behavior: non-mutating extraction through objects and arrays; File/Blob/FileList support;
correct multipart ordering; consistent ClientError envelopes; endpoint configuration; request
cancellation; fresh XSRF headers; one bounded CSRF retry with a checked refresh response; and
correct inference for required, optional, and empty variables. Preserve original upload variables
across retries. Avoid automatic retries of ordinary failed mutations.

Keep transport independent of Mantine, Sonner, routing redirects, and application-specific roles.
Use QueryClient instances scoped appropriately for SPA versus SSR. The starter should run without
a live backend; backend setup and code generation must be documented with `.env.example`.

### Verification required before completion

- Vitest regressions for upload immutability, nested files, field order, HTTP/GraphQL errors,
  invalid envelopes, CSRF retry limits, failed refresh, cancellation, and header/token isolation.
- Type checks for document result inference and required/optional/no-variable operations.
- Composition tests for supported route/UI/tooling selections, including absence of forbidden
  tooling dependencies/configs and absence of Radix imports/dependencies in shadcn output.
- Generate, install, lint, format-check, typecheck, and build both new Mantine and shadcn paths.
- Verify existing routing/UI combinations still assemble and build after shared changes.
- Exercise generated provider/error screens and core Base UI interactions in a browser where
  available. Confirm codegen against a local schema fixture without requiring production access.
- Run root `pnpm lint`, tests, and package dry-run after adding real validation scripts.
- Document the CLI choices, generated commands, backend settings, and migration behavior.

## Verification limits

This is a source review with targeted execution of the existing GraphQL code and manifest merge
behavior. Generated dependency installations and production builds have not been performed yet.
No implementation-completion claim is made. Only this review document was added during the review.
