// Defaults let the starter boot without a backend. Configure these for your API.
export const baseUrl = (import.meta.env.VITE_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')
export const graphqlUrl = import.meta.env.VITE_BASE_GRAPHQL_URL || `${baseUrl}/graphql`
