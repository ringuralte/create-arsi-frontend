import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { tableFeatures, useTable } from '@tanstack/react-table'
import { useEffect, useId, useState } from 'react'

import { useProjectFilters } from '~/hooks/use-project-filters'
import { parseGraphqlErrors } from '~/lib/parse-graphql-errors'

import { ProjectForm } from '../features/projects/project-form'
import {
  getProjectStore,
  projectKeys,
  projectListOptions,
} from '../features/projects/project-queries'
import type { Project, ProjectInput } from '../features/projects/project-store'

import './data-example.css'

const EMPTY_PROJECTS: Project[] = []
const features = tableFeatures({})
const columns: ColumnDef<typeof features, Project>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'status', header: 'Status' },
]
type ProjectChange =
  | { type: 'save'; input: ProjectInput & { id?: string } }
  | { type: 'delete'; id: string }

export function DataExample() {
  const id = useId()
  const queryClient = useQueryClient()
  const store = getProjectStore(queryClient)
  const [editing, setEditing] = useState<Project | null>(null)
  const [revision, setRevision] = useState(0)
  const [message, setMessage] = useState('')
  // Provided by the routing layer: nuqs for React Router, typed search params for TanStack Router.
  const [{ q, page }, setFilters] = useProjectFilters()
  const query = useQuery(projectListOptions(store, { q, page }))
  const mutation = useMutation({
    mutationFn: async (change: ProjectChange) => {
      if (change.type === 'delete') await store.remove(change.id)
      else await store.save(change.input)
    },
    onSuccess: async (_result, change) => {
      setEditing(null)
      setRevision((value) => value + 1)
      setMessage(change.type === 'delete' ? 'Project deleted.' : 'Project saved.')
      await queryClient.invalidateQueries({ queryKey: projectKeys.lists() })
    },
  })
  useEffect(() => {
    if (query.data && !query.isPlaceholderData && query.data.page !== page) {
      setFilters({ page: query.data.page }, 'replace')
    }
  }, [query.data, query.isPlaceholderData, page, setFilters])
  const table = useTable({
    features,
    columns,
    data: query.data?.items ?? EMPTY_PROJECTS,
    getRowId: (project) => project.id,
  })
  const busy = mutation.isPending || query.isPlaceholderData

  function changeSearch(value: string) {
    setFilters({ q: value, page: 1 }, 'replace')
  }

  return (
    <section className="data-example" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Explore sample projects</h2>
      <p>
        Try adding, editing, and deleting projects. Changes stay in this demo and reset on reload.
        Search and page are saved in the URL.
      </p>
      <ProjectForm
        key={`${editing?.id ?? 'new'}-${revision}`}
        project={editing}
        pending={mutation.isPending}
        onSave={(input) => {
          setMessage('')
          mutation.mutate({ type: 'save', input })
        }}
        onCancel={() => {
          setEditing(null)
          mutation.reset()
        }}
      />
      <output>{message}</output>
      {mutation.isError && <p role="alert">{parseGraphqlErrors(mutation.error).join(' ')}</p>}
      <div className="data-example-search">
        <label htmlFor={`${id}-search`}>Search projects</label>
        <div className="data-example-controls">
          <input
            id={`${id}-search`}
            type="search"
            value={q}
            placeholder="Try website or complete"
            onChange={(event) => changeSearch(event.target.value)}
          />
          <button type="button" disabled={!q} onClick={() => changeSearch('')}>
            Clear search
          </button>
        </div>
      </div>
      {query.isPending ? (
        <output>Loading sample projects…</output>
      ) : query.isError ? (
        <div role="alert">
          <p>Sample projects could not be loaded.</p>
          <button type="button" onClick={() => void query.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <output>
            {query.data.total} projects · Page {query.data.page} of {query.data.lastPage}
            {query.isFetching ? ' · Updating…' : ''}
          </output>
          <div className="data-example-table" aria-busy={query.isFetching}>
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
                    <th scope="col">Actions</th>
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getAllCells().map((cell) => (
                      // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- FlexRender renders the cell's text value.
                      <td key={cell.id}>
                        <table.FlexRender cell={cell} />
                      </td>
                    ))}
                    <td>
                      <div className="data-example-controls">
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Edit ${row.original.name}`}
                          onClick={() => {
                            setEditing(row.original)
                            mutation.reset()
                            setMessage('')
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Delete ${row.original.name}`}
                          onClick={() => {
                            if (window.confirm(`Delete ${row.original.name}?`)) {
                              setMessage('')
                              mutation.mutate({ type: 'delete', id: row.original.id })
                            }
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {query.data.items.length === 0 && (
                  <tr>
                    <td colSpan={3}>No projects match your search.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <nav aria-label="Project pages" className="data-example-controls">
            <button
              type="button"
              disabled={busy || query.data.page <= 1}
              onClick={() => setFilters({ page: query.data.page - 1 }, 'push')}
            >
              Previous page
            </button>
            <button
              type="button"
              disabled={busy || query.data.page >= query.data.lastPage}
              onClick={() => setFilters({ page: query.data.page + 1 }, 'push')}
            >
              Next page
            </button>
          </nav>
        </>
      )}
    </section>
  )
}
