import { afterEach, describe, expect, it, vi } from 'vitest'

// base-url.ts reads the environment when it loads, so each case imports a fresh copy.
async function loadBaseUrl() {
  vi.resetModules()
  return import('./base-url')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('base URL', () => {
  it('uses VITE_BASE_URL without a trailing slash', async () => {
    vi.stubEnv('VITE_BASE_URL', 'https://api.example.com/')
    vi.stubEnv('VITE_BASE_GRAPHQL_URL', '')

    const { baseUrl, graphqlUrl } = await loadBaseUrl()

    expect(baseUrl).toBe('https://api.example.com')
    expect(graphqlUrl).toBe('https://api.example.com/graphql')
  })

  it('falls back to the local backend in development', async () => {
    vi.stubEnv('VITE_BASE_URL', '')
    vi.stubEnv('PROD', false)

    expect((await loadBaseUrl()).baseUrl).toBe('http://localhost:8000')
  })

  // Local preview and the end-to-end suite serve the production build from localhost.
  it('falls back in a production build served from localhost', async () => {
    vi.stubEnv('VITE_BASE_URL', '')
    vi.stubEnv('PROD', true)
    vi.stubGlobal('location', { hostname: 'localhost' })

    expect((await loadBaseUrl()).baseUrl).toBe('http://localhost:8000')
  })

  it('refuses to guess the backend in a deployed production build', async () => {
    vi.stubEnv('VITE_BASE_URL', '')
    vi.stubEnv('PROD', true)
    vi.stubGlobal('location', { hostname: 'app.example.com' })

    await expect(loadBaseUrl()).rejects.toThrow(
      'VITE_BASE_URL is not set. Set it to the backend URL before building for production.'
    )
  })
})
