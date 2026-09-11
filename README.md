# create-arsi-frontend

Scaffold a frontend or use its tested modules as an upgrade reference for existing apps.
The stack includes React, TypeScript 7, Vite, typed GraphQL/codegen, TanStack Query/Table,
nuqs, forms and Zod, with Oxlint and Oxfmt. Apollo Client is not included.

Requires Node **24.12+**. This repository uses pnpm.

```bash
pnpm install
node bin/cli.js my-app

# Non-interactive examples
node bin/cli.js my-cms --routing tanstack-router --ui mantine --yes
node bin/cli.js my-web --routing rr-fs-graphql-rq --render-mode ssr --ui shadcn-tailwind --yes
```

| Routing flag       | Routing/rendering                                  |
| ------------------ | -------------------------------------------------- |
| `tanstack-router`  | TanStack file-based SPA (default)                  |
| `rr-fs-graphql-rq` | React Router file-based framework; SPA or SSR      |
| `rr-graphql-rq`    | React Router explicit framework routes; SPA or SSR |
| `basic-spa`        | React Router data-mode SPA                         |

| UI flag           | Included setup                                           |
| ----------------- | -------------------------------------------------------- |
| `mantine`         | Mantine 9, Form, Dates, Modals, Notifications, theme     |
| `shadcn-tailwind` | shadcn/Base UI, Tailwind 4, TanStack Form, Sonner, theme |
| `tailwind`        | Plain Tailwind utilities and a minimal screen            |

Every choice includes Oxc tooling and the shared GraphQL/cache/table reference. Additional
flags: `--skip-install`, `--skip-git`, `--skip-volta`, `--skip-skills`, `--agents claude-code,codex`,
`--package-manager pnpm|npm|yarn`. `--yes` uses defaults and skips the optional Volta prompt.
Existing directories are never overwritten. Git initializes on `dev`; staged files use
Oxfmt/Oxlint and commits use commitlint.

## Agent tooling

Generated apps are ready for Claude Code and Codex without further setup:

- `AGENTS.md` (imported by `CLAUDE.md`) carries the stack, commands and conventions, plus a
  `Project` section to fill in once the requirements are known.
- Official skills for the chosen libraries are installed into `.agents/skills/` at scaffold time
  (Mantine: `mantine-form`, `mantine-combobox`, `mantine-custom-components`; shadcn: `shadcn`;
  React Router: `react-router`) and committed with `skills-lock.json`. TanStack Router and Table
  ship their skills inside `node_modules`; `AGENTS.md` tells agents to load them with
  `npx @tanstack/intent@latest`.
- `.mcp.json` and `.codex/config.toml` declare the shadcn or Mantine MCP server for the chosen UI.
- `.claude/settings.json` formats and lint-fixes every file Claude Code edits (needs `jq`).

The CLI asks once before installing skills (`--yes` accepts). Pass `--skip-skills` for offline or
CI scaffolds and `--agents` to target other agents supported by
`npx skills`. See [the stack matrix](docs/stack.md#agent-tooling) for sources and versions.

Generated apps boot without a backend. They include a local table demo (plus form demos for Mantine/shadcn), an example schema,
generated operation types, and 40+ transport regressions. Configure the backend URLs and schema
in `.env` when connecting a real application.

## Use as an upgrade reference

Read [the stack matrix](docs/stack.md), then follow [the upgrade guide](docs/upgrade-guide.md).
Generate the matching routing/UI combination into a sibling directory and compare the files
listed there. Upgrade the transport independently before tackling framework or UI migrations.
The [initial project review](docs/2026-09-09-project-review.md) records the defects motivating this work.

## Maintain and verify

```bash
pnpm lint
pnpm test
pnpm test:types
pnpm format:check
pnpm verify:templates                 # all 18 supported combinations
pnpm verify:templates --offline       # after their dependencies have been cached
pnpm verify:templates --routing tanstack-router --ui mantine
npm pack --dry-run
```

The matrix generates fresh apps in a temporary directory, installs dependencies, runs codegen,
formats/checks, lints, runs shipped tests, and typechecks/builds each app. It retains outputs,
logs and `results.json` for inspection. See `scripts/ui-smoke.mjs` for browser smoke checks.

Source composition is `templates/base` + `templates/features/routing/<choice>` +
`templates/features/ui/<choice>`. Runtime/compiler/tool versions live in base; routing owns
build/typecheck commands; UI owns providers/styles and its own dependencies. Tests cover the
composed output as well as the shared transport. Template tests and upgrade docs are published
with the package.
