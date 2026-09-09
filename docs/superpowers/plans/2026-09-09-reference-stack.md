# Reference stack implementation plan

> **For agentic workers:** Use test-first implementation and focused parallel agents for independent transport and UI work; integrate and review generated applications in the primary session.

**Goal:** Maintain one tested source for scaffolding and upgrading the portfolio's frontend stack, excluding Apollo Client.

**Architecture:** Compose base, routing, and UI layers; make Oxlint/Oxfmt common to all generated projects. Keep one reusable GraphQL transport, UI-owned providers, routing-owned build/typecheck commands, and explicit upgrade documentation.

**Tech stack:** React 19, TypeScript 7, Vite 8, React Router (framework SSR/SPA and basic SPA), TanStack Router SPA, TanStack Query, graphql-request/codegen, Mantine, shadcn/Base UI, Oxc, Vitest.

**Spec:** `docs/2026-09-09-project-review.md`, amended by the user's request to cover the common portfolio stack, support both routers and TypeScript 7, upgrade dependencies, and serve as an upgrade reference.

## Global constraints

- Preserve existing uncommitted Base UI changes; work on `feat/reference-stack` in this checkout.
- No Apollo Client, Radix primitives, ESLint, Prettier, or Antfu in generated manifests.
- Both router families and both Mantine and shadcn choices must install, lint, typecheck, and build.
- Keep existing plain Tailwind and React Router choices; Oxc replaces the old lint tooling across them.
- TypeScript 7 is released: prefer its stable `tsc`, not the old native preview. Add a documented TypeScript 6 API compatibility alias only if an installed tool requires it.
- Use `app/`, `~/*`, ES modules, single quotes, no semicolons, and strict TypeScript.
- Use current compatible versions verified from npm; document deliberately retained major versions.
- The shared transport must remain usable in existing apps and SSR without shared authentication state.
- No production backend or business-specific credentials are needed to boot or verify templates.

## Task 1: Correct, reusable GraphQL transport

Files: `templates/base/app/lib/graphql-client.ts`, related transport helpers, `tests/graphql-client.test.ts`, `tests/graphql-types.ts`, and three old routing clients.

Interface: `graphqlRequest({ document, variables?, signal?, headers? })`; `graphqlClient({ token?, headers? }).request(options)` compatibility; configuration uses `VITE_BASE_URL` and `VITE_BASE_GRAPHQL_URL`.

- [x] Write and run regressions against the current client for nested upload immutability, nested arrays, error handling and multipart order.
- [x] Implement shared transport with File/Blob/FileList extraction, response validation, ClientError envelopes, checked single CSRF retry, fresh cookie headers, cancellation, and token isolation.
- [x] Cover JSON and multipart failures, abort behavior, no-variable inference, optional variables, and required variables. Remove routing copies only once shared output is used.
- [x] Run `pnpm exec vitest run tests/graphql-client.test.ts` and the TypeScript fixture check.

Example regression contract:

```ts
const variables = { input: { file: new File(['a'], 'a.txt') } }
const original = variables.input.file
await request({ document: uploadDocument, variables })
expect(variables.input.file).toBe(original)
expect([...sentForm.keys()]).toEqual(['operations', 'map', '0'])
```

## Task 2: UI layers and representative stack usage

Files: `templates/features/ui/{mantine,shadcn-tailwind,tailwind}/app`, Mantine PostCSS config.

Interface: each UI exports `AppProviders({ children })` from `app/components/app-providers.tsx`, and `StarterScreen()` from `app/components/starter-screen.tsx`. These must be router-independent. Routing wraps router rendering/error screens in the selected providers.

- [x] Build Mantine provider/theme, notifications/modals, styles and a working form example using Mantine Form and Zod validation.
- [x] Preserve and validate the existing shadcn Base UI catalog, adding providers and a form example with TanStack Form and Zod.
- [x] Add a minimal plain Tailwind provider and starter screen.
- [x] Verify providers, forms, dialogs and theme controls through generated app typechecks and browser interactions; use tests for nontrivial behavior.

## Task 3: CLI composition, packages and routers

Files: `bin/scaffold.js`, `bin/cli.js`, routing layers, base manifests/config, `tests/scaffold.test.js`, root package/config.

Interface: `scaffoldProject({ targetDir, projectName, routing, ui, renderMode })` writes a new target and returns its manifest. It validates options and never overwrites existing destinations. Public CLI offers corresponding flags as well as prompts.

- [x] Write composition tests that generate all combinations and validate delivered provider files, routing commands and dependencies; verify invalid paths/options preserve existing files.
- [x] Extract deterministic composition from the CLI, preserving install/git/Volta choices, and install hooks without rewriting generated manifests via `husky init`.
- [x] Centralize runtime/compiler/tool versions; upgrade compatible packages, configure Oxc and TypeScript 7, and remove conflicting scripts/configs.
- [x] Add TanStack file-based routing, correct all existing router entries, and provide QueryClient/nuqs integration independent of UI.
- [x] Provide local schema/codegen examples, session-safe SSR boundaries and explicit environment examples.
- [x] Run CLI tests, generated checks, codegen and package dry-run.

Example filesystem regression contract:

```js
await scaffoldProject({ targetDir, projectName: 'demo', routing: 'tanstack-router', ui: 'mantine' })
const pkg = JSON.parse(await readFile(join(targetDir, 'package.json'), 'utf8'))
expect(pkg.dependencies['@mantine/core']).toBeDefined()
expect(pkg.dependencies['@tanstack/react-router']).toBeDefined()
expect(pkg.dependencies['react-router']).toBeUndefined()
expect(pkg.devDependencies.eslint).toBeUndefined()
```

## Task 4: Reference documentation and complete validation

Files: `README.md`, `docs/upgrade-guide.md`, `docs/stack.md`, verification scripts, CI workflow, updated `AGENTS.md`.

- [x] Explain supported stacks and version compatibility, including TypeScript 7/legacy compiler API differences.
- [x] Provide ordered migration steps for old clients, tooling, routers, Base UI composition and Mantine providers, with before/after examples and check commands.
- [x] Document common forms, URL state, tables, codegen and error handling; distinguish default dependencies from opt-in business features.
- [x] Generate and run install/lint/format-check/typecheck/build for the full supported matrix; execute browser smoke coverage for representative Mantine and Base UI applications.
- [x] Run root lint/tests, type fixtures, codegen fixture and package dry-run. Inspect package contents for documentation and template completeness.
- [x] Review the final diff and resolve defects before claiming completion.

## Progress and decisions

- Review completed and preserved in `docs/2026-09-09-project-review.md`.
- User clarified both router families, broad shared stack coverage, dependency upgrades, TypeScript 7 and migration-reference use; proceed with that scope.
- Oxc is shared across all paths to avoid maintaining a second obsolete reference toolchain.
- Registry metadata is recorded temporarily in `/tmp/arsi-package-versions.json`; stable TypeScript is 7.0.2, Vite 8.2.2, React Router 8.3.1, Mantine 9.6.0.

- Implemented and reviewed shared transport, routing composition, UI providers/examples and upgrade documentation.
- Full generated matrix passed all 18 combinations: install, codegen, format/check, type-aware lint, 56 shipped tests per app and production builds including TypeScript 7 checks.
- Root regressions cover the transport, typed variables, scaffold safety/composition and error-message extraction.
- Full CLI smoke installed dependencies, formatted output, initialized the `dev` branch and created a clean conventional initial commit.
- Detailed final validation and practical limits are recorded in `docs/2026-09-09-verification.md`.
