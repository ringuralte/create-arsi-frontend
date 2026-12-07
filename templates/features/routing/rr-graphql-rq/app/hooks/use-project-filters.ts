import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs'
import { useCallback } from 'react'

import type { SetProjectFilters } from '~/features/projects/project-search'

/**
 * The project list's search and page, kept in the URL by nuqs. React Router's own
 * `useSearchParams` returns untyped strings; nuqs parses them and drops defaults from the URL.
 */
export function useProjectFilters() {
  const [filters, setQuery] = useQueryStates({
    q: parseAsString.withDefault(''),
    page: parseAsInteger.withDefault(1),
  })
  const setFilters = useCallback<SetProjectFilters>(
    (patch, history) => {
      void setQuery(patch, { history })
    },
    [setQuery]
  )
  return [filters, setFilters] as const
}
