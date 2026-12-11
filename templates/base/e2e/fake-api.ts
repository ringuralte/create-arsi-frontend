import type { Page, Route } from '@playwright/test'
import { loadEnv } from 'vite'

import { sessionExpired } from '../app/test/responses'

/**
 * A stand-in for the API, driven through `page.route`, so the suite needs no server.
 *
 * Journeys only say `signIn()`, `expireSession()` and `handle(...)`. An operation that needs a
 * session answers with `sessionExpired()` (the builder component tests use) until `signIn()`.
 * The backend-specific part is Laravel Sanctum's CSRF check: `/sanctum/csrf-cookie` sets
 * `XSRF-TOKEN`, and a mutation without a matching `X-XSRF-TOKEN` gets 419. On another backend,
 * change that block and `app/test/responses.ts`, not the journeys.
 *
 * Register what a flow needs with `api.handle(name, resolve)`. An operation nobody registered
 * fails the test (see `fixtures.ts`), so a new request can never pass as a silent error.
 */

/** The API the production build talks to: `VITE_BASE_URL` from `.env` / `.env.production`. */
const env = loadEnv('production', process.cwd(), 'VITE_')
export const API_ORIGIN = new URL(env.VITE_BASE_URL || 'http://localhost:8000').origin
const GRAPHQL_URL = env.VITE_BASE_GRAPHQL_URL || `${API_ORIGIN}/graphql`

const SESSION_COOKIE = 'laravel_session'
const XSRF_TOKEN = 'fake-xsrf-token%3D'

export type Variables = Record<string, unknown>
export type GraphqlResult =
  | { data: unknown }
  | { data?: null; errors: { message: string; extensions?: Record<string, unknown> }[] }

export interface OperationRequest {
  variables: Variables
  headers: Record<string, string>
  /** True when the request carries the session cookie from `signIn()`. */
  authenticated: boolean
}

interface Handler {
  resolve: (request: OperationRequest) => GraphqlResult | Promise<GraphqlResult>
  /** Answer without a session, like a login mutation or a public query. */
  public: boolean
}

export interface SentOperation {
  name: string
  variables: Variables
  headers: Record<string, string>
}

/** The body the app gets for a missing or expired session; the same builder component tests use. */
async function sessionExpiredBody() {
  return (await sessionExpired().json()) as GraphqlResult
}

function cookieValue(header: string | undefined, name: string) {
  return header
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

export class FakeApi {
  /** Every GraphQL operation the app sent, in order. */
  sent: SentOperation[] = []
  /** Operations nobody registered; the fixture fails the test if any arrive. */
  unknown: string[] = []

  private readonly handlers = new Map<string, Handler>()
  private session: string | null = null
  private sessionCount = 0

  constructor(private readonly page: Page) {}

  /** Answer the named query or mutation. Operations need a session unless `public` is set. */
  handle(name: string, resolve: Handler['resolve'], options: { public?: boolean } = {}) {
    this.handlers.set(name, { resolve, public: options.public ?? false })
  }

  /** Starts with a valid session cookie, as if the user had logged in earlier. */
  async signIn() {
    this.session = `session-${++this.sessionCount}`
    await this.page.context().addCookies([
      { name: SESSION_COOKIE, value: this.session, url: API_ORIGIN, httpOnly: true },
      { name: 'XSRF-TOKEN', value: XSRF_TOKEN, url: API_ORIGIN },
    ])
  }

  /** The server forgets the session, as when it times out; the browser keeps its cookie. */
  expireSession() {
    this.session = null
  }

  operations(name: string) {
    return this.sent.filter((operation) => operation.name === name)
  }

  async install() {
    await this.page.route(`${API_ORIGIN}/**`, (route) => this.respond(route))
  }

  private async respond(route: Route) {
    const request = route.request()
    const headers = await request.allHeaders()
    const cors = {
      'access-control-allow-origin': headers.origin ?? '*',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, accept, x-xsrf-token, x-requested-with',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })

    const url = new URL(request.url())
    // Laravel (Sanctum) CSRF: the cookie endpoint, and the header check below. The only
    // backend-specific behavior here besides the session-expired body (`app/test/responses.ts`).
    if (url.pathname === '/sanctum/csrf-cookie') {
      return route.fulfill({
        status: 204,
        headers: { ...cors, 'set-cookie': `XSRF-TOKEN=${XSRF_TOKEN}; Path=/; SameSite=Lax` },
      })
    }
    if (`${url.origin}${url.pathname}` !== GRAPHQL_URL) {
      return route.fulfill({ status: 404, headers: cors })
    }

    const body = request.postDataJSON() as { query: string; variables?: Variables } | null
    const match = /^\s*(query|mutation)\s+(\w+)/.exec(body?.query ?? '')
    const kind = match?.[1]
    const name = match?.[2] ?? 'anonymous'
    const variables = body?.variables ?? {}
    this.sent.push({ name, variables, headers })

    // Laravel's VerifyCsrfToken: the header must echo the cookie on state-changing requests.
    if (kind === 'mutation' && headers['x-xsrf-token'] !== decodeURIComponent(XSRF_TOKEN)) {
      return route.fulfill({
        status: 419,
        headers: cors,
        json: { message: 'CSRF token mismatch.' },
      })
    }

    const handler = this.handlers.get(name)
    if (!handler) {
      this.unknown.push(name)
      return route.fulfill({
        headers: cors,
        json: { data: null, errors: [{ message: `The fake API does not handle ${name}` }] },
      })
    }
    const authenticated =
      this.session !== null && cookieValue(headers.cookie, SESSION_COOKIE) === this.session
    if (!handler.public && !authenticated) {
      return route.fulfill({ headers: cors, json: await sessionExpiredBody() })
    }
    const result = await handler.resolve({ variables, headers, authenticated })
    return route.fulfill({ headers: cors, json: result })
  }
}
