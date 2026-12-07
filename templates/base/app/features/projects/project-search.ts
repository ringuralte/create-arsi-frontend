import { z } from 'zod'

import type { ProjectFilters } from './project-store'

/**
 * The project list's URL search params. TanStack Router validates its `/` route with this
 * schema, so `useSearch()` is typed and a bad value falls back instead of throwing. React Router
 * has no typed search params; its layers parse the same keys with nuqs.
 */
export const projectSearchSchema = z.object({
  // Coerced, so a hand-typed `?q=123` (parsed as a number) still searches for "123".
  q: z.coerce.string().default('').catch(''),
  page: z.coerce.number().int().positive().default(1).catch(1),
})

/** Values left out of the URL: `/` rather than `/?q=&page=1`. */
export const projectSearchDefaults: ProjectFilters = { q: '', page: 1 }

/** `push` adds a history entry (paging); `replace` does not (typing in the search box). */
export type FilterHistory = 'push' | 'replace'

export type SetProjectFilters = (patch: Partial<ProjectFilters>, history: FilterHistory) => void
