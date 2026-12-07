import { getRouteApi } from '@tanstack/react-router'
import { useCallback } from 'react'

import type { SetProjectFilters } from '~/features/projects/project-search'

const route = getRouteApi('/')

/**
 * The project list's search and page, typed by the `/` route's `validateSearch`
 * (`app/routes/index.tsx`). TanStack Router parses and validates search params itself, so no
 * URL-state library is needed.
 */
export function useProjectFilters() {
  const filters = route.useSearch()
  const navigate = route.useNavigate()
  const setFilters = useCallback<SetProjectFilters>(
    (patch, history) => {
      void navigate({
        search: (previous) => ({ ...previous, ...patch }),
        replace: history === 'replace',
      })
    },
    [navigate]
  )
  return [filters, setFilters] as const
}
