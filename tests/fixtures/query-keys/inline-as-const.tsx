import { useQueryClient } from '@tanstack/react-query'

export function RefreshButton() {
  const queryClient = useQueryClient()
  return (
    <button
      onClick={() => {
        void queryClient.invalidateQueries({ queryKey: ['things'] as const })
        void queryClient.invalidateQueries({ queryKey: ['others'] satisfies readonly string[] })
      }}
    >
      Refresh
    </button>
  )
}
