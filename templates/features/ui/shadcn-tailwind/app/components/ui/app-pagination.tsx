import { buttonVariants } from '~/components/ui/button'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '~/components/ui/pagination'
import { cn } from '~/lib/utils'

interface Props {
  currentPage: number
  handlePagePagination: (value: number) => void
  lastPage: number
}

type PaginationEntry = number | 'ellipsis'

function getPaginationEntries(currentPage: number, lastPage: number): PaginationEntry[] {
  if (lastPage < 1) return []

  const pageNumbers = new Set([1, lastPage])
  const firstNearbyPage = Math.max(1, currentPage - 2)
  const lastNearbyPage = Math.min(lastPage, currentPage + 2)

  for (let page = firstNearbyPage; page <= lastNearbyPage; page += 1) {
    pageNumbers.add(page)
  }

  const entries: PaginationEntry[] = []
  const sortedPageNumbers = [...pageNumbers].sort((a, b) => a - b)

  sortedPageNumbers.forEach((page, index) => {
    const previousPage = sortedPageNumbers[index - 1]
    if (previousPage !== undefined && page - previousPage > 1) {
      entries.push('ellipsis')
    }
    entries.push(page)
  })

  return entries
}

export default function AppPagination({ currentPage, handlePagePagination, lastPage }: Props) {
  return (
    <Pagination>
      <PaginationContent>
        {getPaginationEntries(currentPage, lastPage).map((entry, index) => {
          if (entry === 'ellipsis') {
            return (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            )
          }

          const isActive = entry === currentPage

          return (
            <PaginationItem key={entry}>
              <button
                type="button"
                aria-current={isActive ? 'page' : undefined}
                data-slot="pagination-link"
                data-active={isActive}
                className={cn(
                  buttonVariants({ variant: isActive ? 'outline' : 'ghost', size: 'icon' })
                )}
                onClick={() => handlePagePagination(entry)}
              >
                {entry}
              </button>
            </PaginationItem>
          )
        })}
      </PaginationContent>
    </Pagination>
  )
}
