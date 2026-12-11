import { queryOptions } from '@tanstack/react-query'

declare function getThing(id: string): Promise<string>

// The same builder as in a -queries.ts file, but .tsx files may not hold inline keys.
export function thingDetailOptions(id: string) {
  return queryOptions({ queryKey: ['things', 'detail', id], queryFn: () => getThing(id) })
}
