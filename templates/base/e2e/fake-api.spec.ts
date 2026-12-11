import { sessionExpired } from '../app/test/responses'
import { API_ORIGIN } from './fake-api'
import { expect, test } from './fixtures'

// How the fake behaves, shown with plain fetch calls from the page. Real flows go through the
// app's screens instead; delete this file once yours cover sign-in and an expired session.

async function post(page: import('@playwright/test').Page, query: string, xsrf?: string) {
  return page.evaluate(
    async ({ url, query, xsrf }) => {
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', ...(xsrf ? { 'x-xsrf-token': xsrf } : {}) },
        body: JSON.stringify({ query }),
      })
      return { status: response.status, body: await response.json() }
    },
    { url: `${API_ORIGIN}/graphql`, query, xsrf }
  )
}

test.beforeEach(async ({ page, api }) => {
  api.handle('Viewer', () => ({ data: { viewer: { id: '1', name: 'Alex Morgan' } } }))
  api.handle('UpdateProfile', ({ variables }) => ({
    data: { updateProfile: { id: '1', name: variables.name } },
  }))
  await page.goto('/')
})

test('reports an expired session until signed in, and again after the session expires', async ({
  page,
  api,
}) => {
  const expiredBody: unknown = await sessionExpired().json()
  const signedOut = await post(page, 'query Viewer { viewer { id name } }')
  expect(signedOut.status).toBe(sessionExpired().status)
  expect(signedOut.body).toEqual(expiredBody)

  await api.signIn()
  const signedIn = await post(page, 'query Viewer { viewer { id name } }')
  expect(signedIn.body.data.viewer.name).toBe('Alex Morgan')

  api.expireSession()
  const expired = await post(page, 'query Viewer { viewer { id name } }')
  expect(expired.body).toEqual(expiredBody)
})

// Laravel (Sanctum) CSRF: replace this test with the fake's CSRF rule on another backend.
test('rejects a mutation without the XSRF header with 419, like Sanctum', async ({ page, api }) => {
  await api.signIn()
  const mutation = 'mutation UpdateProfile { updateProfile(name: "Sam") { id name } }'

  expect((await post(page, mutation)).status).toBe(419)
  const accepted = await post(page, mutation, 'fake-xsrf-token=')
  expect(accepted.status).toBe(200)
  expect(api.operations('UpdateProfile')).toHaveLength(2)
})
