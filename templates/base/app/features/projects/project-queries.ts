import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'

import { createProjectStore } from './project-store'
import type { ProjectFilters } from './project-store'

// Match the query cache lifetime, without sharing mutable data across SSR requests.
const stores = new WeakMap<QueryClient, ReturnType<typeof createProjectStore>>()

export function getProjectStore(client: QueryClient) {
  let store = stores.get(client)
  if (!store) {
    store = createProjectStore()
    stores.set(client, store)
  }
  return store
}

export const projectKeys = {
  all: ['demo-projects'] as const,
  lists: () => [...projectKeys.all, 'list'] as const,
  list: (filters: ProjectFilters) => [...projectKeys.lists(), filters] as const,
}

export function projectListOptions(
  store: ReturnType<typeof createProjectStore>,
  filters: ProjectFilters
) {
  return queryOptions({
    queryKey: projectKeys.list(filters),
    queryFn: ({ signal }) => store.list(filters, signal),
    placeholderData: keepPreviousData,
  })
}
