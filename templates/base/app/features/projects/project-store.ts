export const projectStatuses = ['Planning', 'In progress', 'Complete'] as const
export type ProjectStatus = (typeof projectStatuses)[number]
export interface ProjectInput {
  name: string
  status: ProjectStatus
}
export interface Project extends ProjectInput {
  id: string
}
export interface ProjectFilters {
  q: string
  page: number
}
export interface ProjectPage {
  items: Project[]
  total: number
  page: number
  lastPage: number
}

const PAGE_SIZE = 3
const initialProjects: Project[] = [
  { id: 'website', name: 'Marketing website', status: 'In progress' },
  { id: 'dashboard', name: 'Customer dashboard', status: 'Planning' },
  { id: 'inventory', name: 'Inventory manager', status: 'Complete' },
  { id: 'booking', name: 'Booking portal', status: 'In progress' },
]

/** Local API stand-in, scoped to an app QueryClient; never a shared SSR data store. */
export function createProjectStore() {
  let projects = initialProjects.map((project) => ({ ...project }))
  let nextId = 1
  return {
    async list(filters: ProjectFilters, signal?: AbortSignal): Promise<ProjectPage> {
      signal?.throwIfAborted()
      await Promise.resolve()
      signal?.throwIfAborted()
      const term = filters.q.trim().toLowerCase()
      const matches = projects.filter((project) =>
        `${project.name} ${project.status}`.toLowerCase().includes(term)
      )
      const lastPage = Math.max(1, Math.ceil(matches.length / PAGE_SIZE))
      const requestedPage =
        Number.isSafeInteger(filters.page) && filters.page > 0 ? filters.page : 1
      const page = Math.min(requestedPage, lastPage)
      return {
        items: matches
          .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
          .map((project) => ({ ...project })),
        total: matches.length,
        page,
        lastPage,
      }
    },
    async save(input: ProjectInput & { id?: string }): Promise<Project> {
      const name = input.name.trim()
      if (name.length < 2 || name.length > 80)
        throw new Error('Use a project name between 2 and 80 characters.')
      if (!projectStatuses.includes(input.status)) throw new Error('Choose a valid project status.')
      const project = { id: input.id ?? `project-${nextId++}`, name, status: input.status }
      if (input.id !== undefined) {
        if (!projects.some((item) => item.id === input.id))
          throw new Error('This project no longer exists.')
        projects = projects.map((item) => (item.id === input.id ? project : item))
      } else projects = [...projects, project]
      return { ...project }
    },
    async remove(id: string): Promise<void> {
      if (!projects.some((project) => project.id === id))
        throw new Error('This project no longer exists.')
      projects = projects.filter((project) => project.id !== id)
    },
  }
}
