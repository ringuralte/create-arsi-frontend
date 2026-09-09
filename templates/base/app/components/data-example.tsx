import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { tableFeatures, useTable } from '@tanstack/react-table'
import { parseAsString, useQueryState } from 'nuqs'
import { useId, useMemo } from 'react'

import './data-example.css'

interface DemoProject {
  id: string
  name: string
  status: 'Planning' | 'In progress' | 'Complete'
}

const DEMO_PROJECTS: DemoProject[] = [
  { id: 'website', name: 'Marketing website', status: 'In progress' },
  { id: 'dashboard', name: 'Customer dashboard', status: 'Planning' },
  { id: 'inventory', name: 'Inventory manager', status: 'Complete' },
  { id: 'booking', name: 'Booking portal', status: 'In progress' },
]
const EMPTY_PROJECTS: DemoProject[] = []
const features = tableFeatures({})
const columns: ColumnDef<typeof features, DemoProject>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'status', header: 'Status' },
]

// An asynchronous local fixture: replace this with your API call when ready.
function loadDemoProjects(): Promise<DemoProject[]> {
  return Promise.resolve(DEMO_PROJECTS)
}

export function DataExample() {
  const id = useId()
  const [search, setSearch] = useQueryState('q', parseAsString.withDefault(''))
  const {
    data = EMPTY_PROJECTS,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['demo-projects'],
    queryFn: loadDemoProjects,
  })
  const filteredProjects = useMemo(() => {
    const term = search.trim().toLowerCase()
    return data.filter((project) =>
      `${project.name} ${project.status}`.toLowerCase().includes(term)
    )
  }, [data, search])
  const table = useTable({
    features,
    columns,
    data: filteredProjects,
    getRowId: (project) => project.id,
  })
  const rows = table.getRowModel().rows

  return (
    <section className="data-example" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Explore sample projects</h2>
      <p id={`${id}-description`}>
        These projects are local demo data. Search by name or status, then reload or share the URL
        to keep your filter.
      </p>
      <div className="data-example-search">
        <label htmlFor={`${id}-search`}>Search projects</label>
        <div className="data-example-controls">
          <input
            id={`${id}-search`}
            type="search"
            value={search}
            placeholder="Try website or complete"
            aria-describedby={`${id}-description`}
            onChange={(event) => void setSearch(event.target.value)}
          />
          <button type="button" disabled={!search} onClick={() => void setSearch(null)}>
            Clear search
          </button>
        </div>
      </div>
      {isPending ? (
        <output>Loading sample projects…</output>
      ) : isError ? (
        <div role="alert">
          <p>Sample projects could not be loaded.</p>
          <button type="button" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <output>
            {rows.length} of {data.length} projects
          </output>
          <div className="data-example-table">
            <table>
              <caption>Sample projects</caption>
              <thead>
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => (
                      // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- FlexRender renders the column header text.
                      <th key={header.id} scope="col">
                        <table.FlexRender header={header} />
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {row.getAllCells().map((cell) => (
                      // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- FlexRender renders the cell's text value.
                      <td key={cell.id}>
                        <table.FlexRender cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length}>No projects match your search.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
