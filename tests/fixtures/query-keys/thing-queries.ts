import { queryOptions } from '@tanstack/react-query'

declare function getThing(id: string): Promise<string>
declare function getThings(search: string): Promise<string[]>

export const thingKeys = {
  all: ['things'] as const,
  lists: () => [...thingKeys.all, 'list'] as const,
  list: (search: string) => [...thingKeys.lists(), search] as const,
  details: () => [...thingKeys.all, 'detail'] as const,
  detail: (id: string) => [...thingKeys.details(), id] as const,
}

export function thingListOptions(search: string) {
  return queryOptions({ queryKey: thingKeys.list(search), queryFn: () => getThings(search) })
}

export function thingDetailOptions(id: string) {
  return queryOptions({ queryKey: thingKeys.detail(id), queryFn: () => getThing(id) })
}
