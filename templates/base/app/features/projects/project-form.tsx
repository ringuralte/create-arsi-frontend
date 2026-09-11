import { useId } from 'react'

import { projectStatuses } from './project-store'
import type { Project, ProjectInput } from './project-store'

interface Props {
  project: Project | null
  pending: boolean
  onSave: (input: ProjectInput & { id?: string }) => void
  onCancel: () => void
}

export function ProjectForm({ project, pending, onSave, onCancel }: Props) {
  const id = useId()
  return (
    <form
      className="data-example-editor"
      aria-label={project ? 'Edit project' : 'Add project'}
      onSubmit={(event) => {
        event.preventDefault()
        const values = new FormData(event.currentTarget)
        const status = projectStatuses.find((value) => value === values.get('status'))
        const name = values.get('name')
        if (status && typeof name === 'string') onSave({ id: project?.id, name, status })
      }}
    >
      <div>
        <label htmlFor={`${id}-name`}>Project name</label>
        <input
          id={`${id}-name`}
          name="name"
          defaultValue={project?.name ?? ''}
          required
          minLength={2}
          maxLength={80}
          disabled={pending}
        />
      </div>
      <div>
        <label htmlFor={`${id}-status`}>Project status</label>
        <select
          id={`${id}-status`}
          name="status"
          defaultValue={project?.status ?? 'Planning'}
          disabled={pending}
        >
          {projectStatuses.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
      </div>
      <button type="submit" disabled={pending}>
        {project ? 'Save project' : 'Add project'}
      </button>
      {project && (
        <button type="button" disabled={pending} onClick={onCancel}>
          Cancel editing
        </button>
      )}
    </form>
  )
}
