import { lazy, Suspense } from 'react'

// Development only. In a production build this is null and the import is dropped, so the
// package (a devDependency) is never loaded at runtime: not in the browser, not on an SSR server.
const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((module) => ({
        default: module.ReactQueryDevtools,
      }))
    )
  : null

/** TanStack Query devtools, in `pnpm dev` only. Mount it inside `QueryClientProvider`. */
export function QueryDevtools() {
  if (!ReactQueryDevtools) return null
  return (
    <Suspense fallback={null}>
      <ReactQueryDevtools />
    </Suspense>
  )
}
