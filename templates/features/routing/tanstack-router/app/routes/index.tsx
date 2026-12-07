import { createFileRoute, stripSearchParams } from '@tanstack/react-router'

import { ReferenceScreen } from '~/components/reference-screen'
import { projectSearchDefaults, projectSearchSchema } from '~/features/projects/project-search'

export const Route = createFileRoute('/')({
  // Typed, validated search params: `Route.useSearch()` returns `{ q: string; page: number }`.
  validateSearch: projectSearchSchema,
  // Keep default values out of the URL.
  search: { middlewares: [stripSearchParams(projectSearchDefaults)] },
  component: ReferenceScreen,
})
