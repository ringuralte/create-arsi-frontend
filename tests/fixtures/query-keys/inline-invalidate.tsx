import { useQueryClient } from '@tanstack/react-query'

export function RefreshButton() {
  const queryClient = useQueryClient()
  return (
    <button onClick={() => queryClient.invalidateQueries({ queryKey: ['things'] })}>Refresh</button>
  )
}
