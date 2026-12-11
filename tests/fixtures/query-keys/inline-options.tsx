import { queryOptions } from '@tanstack/react-query'

declare function getThing(id: string): Promise<string>

export function thingOptions(id: string) {
  return queryOptions({ queryKey: ['things'], queryFn: () => getThing(id) })
}
