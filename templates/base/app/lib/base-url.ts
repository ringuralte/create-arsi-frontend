const localBackend = 'http://localhost:8000'

// A production build served from localhost is a local preview or the end-to-end suite. Anywhere
// else a missing VITE_BASE_URL is a deploy mistake, so fail instead of calling localhost.
// On an SSR server there is no location; the server's own environment decides there.
function servedLocally() {
  const hostname = globalThis.location?.hostname
  return hostname === undefined || ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
}

function configuredBaseUrl() {
  const configured = import.meta.env.VITE_BASE_URL
  if (configured) return configured
  if (import.meta.env.PROD && !servedLocally()) {
    throw new Error(
      'VITE_BASE_URL is not set. Set it to the backend URL before building for production.'
    )
  }
  return localBackend
}

// Defaults let the starter boot without a backend. Configure these for your API.
export const baseUrl = configuredBaseUrl().replace(/\/$/, '')
export const graphqlUrl = import.meta.env.VITE_BASE_GRAPHQL_URL || `${baseUrl}/graphql`
