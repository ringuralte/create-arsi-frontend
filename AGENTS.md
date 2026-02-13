# AGENTS.md - Agentic Coding Guidelines

## Project Overview

This is `create-arsi-frontend` - a CLI tool for scaffolding modern React applications with pre-configured setups including React Router, shadcn/ui, GraphQL, and more.

**Repository Type:** CLI scaffolding tool with template system  
**Package Manager:** pnpm (enforced via packageManager field)  
**Node Version:** >= 20.0.0  
**Module System:** ES Modules (type: "module")

---

## Build Commands

### Root Project (CLI Tool)
```bash
pnpm install            # Install dependencies
pnpm run prepublishOnly # Publish (dry run)
```

### Generated Projects (Templates)

**Basic SPA Template:**
```bash
pnpm dev          # Start dev server
pnpm build        # Type-check and build for production
pnpm preview      # Preview production build
pnpm lint         # Run ESLint
pnpm lint:fix     # Run ESLint with auto-fix
pnpm format       # Alias for lint:fix
pnpm codegen      # Generate GraphQL types
```

**React Router Framework Template:**
```bash
pnpm dev              # Start dev server
pnpm build:production # Build for production
pnpm build:staging    # Build for staging
pnpm start            # Start production server
pnpm typecheck        # Run React Router typegen + TypeScript
pnpm lint             # Run ESLint
pnpm lint:fix         # Run ESLint with auto-fix
pnpm format           # Alias for lint:fix
pnpm codegen          # Generate GraphQL types
```

### Testing
**No test runner currently configured.** If adding tests, use Vitest:
```bash
pnpm vitest run src/components/Button.test.tsx  # Single test
pnpm vitest                                      # Watch mode
```

---

## Code Style Guidelines

### ESLint Configuration
Uses `@antfu/eslint-config` with React support. See `templates/features/ui/*/eslint.config.js`.

### Import Conventions
1. **Order:** ESLint auto-sorts imports - don't manually organize
2. **Type imports:** Use `import type { Foo } from 'bar'` for types
3. **Path aliases:** Use `~/*` for app directory imports (e.g., `~/components/ui/button`)

### Formatting Rules
- **Semicolons:** Disabled (ASI)
- **Quotes:** Single quotes
- **Trailing commas:** ES5 compatible
- **Indent:** 2 spaces
- **Line endings:** LF

### TypeScript Conventions
- **Target:** ES2022
- **Module:** ESNext with bundler resolution
- **Strict mode:** Enabled
- **Unused locals/parameters:** Must be handled (compiler errors)
- **JSX:** react-jsx transform
- **Path mapping:** `~/*` maps to `./app/*`

### Naming Conventions
- **Components:** PascalCase (`Button.tsx`)
- **Hooks:** camelCase with `use` prefix (`useAuth.ts`)
- **Utilities:** camelCase (`cn.ts`)
- **Types/Interfaces:** PascalCase (`UserProfile`)
- **Constants:** UPPER_SNAKE_CASE
- **File names:** kebab-case for non-components

### React Patterns
1. **Components:** Use function declarations, not arrow functions
2. **Props:** Destructure inline in function parameters
3. **React Compiler:** Enabled via babel plugin in vite.config.ts

### Tailwind CSS Conventions
1. **Class merging:** Always use `cn()` utility from `~/lib/utils`
2. **CVA:** Use class-variance-authority for component variants
3. **Organization:** Layout → Sizing → Spacing → Colors/Typography

### Error Handling
1. **GraphQL:** Use `ClientError` from graphql-request for type checking
2. **Async:** Always use try/catch for async operations
3. **CSRF:** Automatic retry logic exists in graphql-client

### Git Conventions
**Commit format (enforced by commitlint):**
```
<type>(<scope>): <subject>
```
Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

**Pre-commit hooks:** Husky + lint-staged runs `eslint --fix` on staged files

---

## Project Structure

```
create-arsi-frontend/
├── bin/                          # CLI implementation
│   ├── cli.js                    # Main CLI entry
│   └── vite-config-modifier.js   # Vite config modification utility
├── templates/
│   ├── base/                     # Base files for all projects
│   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   ├── graphql/
│   │   │   └── types/
│   │   └── package.json
│   └── features/
│       ├── routing/              # Routing templates
│       │   ├── basic-spa/
│       │   ├── rr-graphql-rq/
│       │   └── rr-fs-graphql-rq/
│       └── ui/                   # UI templates
│           ├── tailwind/
│           └── shadcn-tailwind/
└── docs/                         # Documentation
```

---

## Key Dependencies

- **React:** ^19.2.3 (with React Compiler)
- **React Router:** ^7.11.0
- **Vite:** ^7.3.0
- **TypeScript:** ~5.9.3
- **ESLint:** ^9.39.2 with @antfu/eslint-config
- **Tailwind CSS:** ^4.1.18 (when selected)
- **TanStack Query:** ^5.90.16
- **GraphQL:** ^16.12.0 with graphql-request

---

## Notes for Agents

1. **Always run `pnpm lint` after making changes**
2. **The CLI modifies vite.config.ts programmatically** - see `bin/vite-config-modifier.js`
3. **Template merging:** Templates are merged during project creation (base + routing + UI)
4. **No tests currently exist** - if adding tests, configure Vitest
5. **Package.json merging:** Uses custom merge logic in `bin/cli.js`
6. **Git initialization:** CLI creates projects with a `dev` branch (not `main`)
