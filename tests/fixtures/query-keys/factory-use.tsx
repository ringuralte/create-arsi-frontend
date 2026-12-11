import { useQuery, useQueryClient } from '@tanstack/react-query'

import { thingDetailOptions, thingKeys } from './thing-queries'

export function Thing({ id }: { id: string }) {
  const queryClient = useQueryClient()
  const { data } = useQuery(thingDetailOptions(id))
  return (
    <button onClick={() => queryClient.invalidateQueries({ queryKey: thingKeys.lists() })}>
      {data}
    </button>
  )
}
