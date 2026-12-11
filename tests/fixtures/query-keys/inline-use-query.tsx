import { useQuery } from '@tanstack/react-query'

declare function getThing(id: string): Promise<string>

export function Thing({ id }: { id: string }) {
  const { data } = useQuery({ queryKey: ['things', id], queryFn: () => getThing(id) })
  return <p>{data}</p>
}
