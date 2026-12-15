# `app/hooks`

React hooks shared by more than one feature.

| File                     | What it gives you                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `use-boolean.ts`         | `useBoolean()` returns `{ isOpen, toggle }`. `toggle(true)` and `toggle(false)` set the value, so it fits a dialog's `onOpenChange`. |
| `use-project-filters.ts` | The project list's search and page, kept in the URL. Each router supplies its own version; copy its shape for new lists.             |
| `use-mobile.ts`          | shadcn only: whether the screen is narrower than the mobile breakpoint.                                                              |

Data hooks for one feature (queries, mutations) stay in that feature's folder.
