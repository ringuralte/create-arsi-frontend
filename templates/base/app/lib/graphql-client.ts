import type { TypedDocumentString } from '../gql/graphql'
import { XSRF_HEADER, csrfCookieUrl, readXsrfToken, shouldRefreshCsrf } from './backend/laravel'
import { baseUrl, graphqlUrl } from './base-url'
import type { GraphqlErrorEntry } from './client-error'
import { ClientError, NetworkError } from './client-error'
import type { UploadProgress } from './upload-with-progress'

export type { ClientErrorRequest, ClientErrorResponse, GraphqlErrorEntry } from './client-error'
export type { UploadProgress } from './upload-with-progress'
export { ClientError, NetworkError }

// Codegen represents no variables with an index signature, so keyof is insufficient.
export type GraphqlRequestOptions<TResult, TVariables extends object> = (Record<
  never,
  never
> extends TVariables
  ? { variables?: TVariables }
  : { variables: TVariables }) & {
  /** A codegen document (`documentMode: 'string'`). */
  document: TypedDocumentString<TResult, TVariables>
  signal?: AbortSignal
  headers?: HeadersInit
  /**
   * Reports upload progress when the variables contain files. The upload then goes through
   * XMLHttpRequest, loaded on first use; without this option every request uses fetch.
   */
  onUploadProgress?: (progress: UploadProgress) => void
}

export interface GraphQLClientOptions {
  token?: string
  headers?: HeadersInit
}

export interface GraphqlClientConfig extends GraphQLClientOptions {
  endpoint?: string
  csrfUrl?: string
  fetch?: typeof fetch
  /** Defaults to document.cookie in the browser; inject request cookies for SSR. */
  getCookie?: () => string
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Copies containers without touching the caller; repeated references are not cycles. */
function extractFiles(variables: object | undefined) {
  const files = new Map<Blob, string[]>()
  const ancestors = new Set<object>()

  function visit(value: unknown, path: string): unknown {
    if (typeof Blob !== 'undefined' && value instanceof Blob) {
      const paths = files.get(value)
      if (paths) paths.push(path)
      else files.set(value, [path])
      return null
    }
    if (value === null || typeof value !== 'object' || value instanceof Date) return value
    if (ancestors.has(value)) throw new TypeError(`Circular GraphQL variables at ${path}`)

    ancestors.add(value)
    try {
      if (typeof FileList !== 'undefined' && value instanceof FileList)
        return Array.from(value, (file, index) => visit(file, `${path}.${index}`))
      if (Array.isArray(value))
        return value.map((item: unknown, index) => visit(item, `${path}.${index}`))

      // Preserve custom scalar serialization (e.g. a class implementing toJSON).
      const prototype: unknown = Object.getPrototypeOf(value)
      if (prototype !== Object.prototype && prototype !== null) return value
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, visit(item, `${path}.${key}`)])
      )
    } finally {
      ancestors.delete(value)
    }
  }

  const clone = visit(variables, 'variables')
  return { variables: isObject(clone) ? clone : undefined, files }
}

function readCookie() {
  return typeof document === 'undefined' ? '' : document.cookie
}

function parseEnvelope(body: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(body)
    return isObject(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function responseErrors(value: unknown): GraphqlErrorEntry[] | undefined {
  if (!Array.isArray(value)) return undefined
  return value.filter(
    (error): error is GraphqlErrorEntry => isObject(error) && typeof error.message === 'string'
  )
}

/** Every failure, on either transport, becomes the same ClientError shape. */
async function readResponse(response: Response, query: string, variables?: object) {
  const body = await response.text()
  const envelope = parseEnvelope(body)
  const errors = responseErrors(envelope?.errors)
  const invalidErrors =
    envelope?.errors !== undefined &&
    (!Array.isArray(envelope.errors) || envelope.errors.length !== errors?.length)
  const invalidData = envelope?.data !== null && !isObject(envelope?.data)
  const invalidExtensions = envelope?.extensions !== undefined && !isObject(envelope.extensions)
  if (
    !response.ok ||
    !envelope ||
    invalidData ||
    invalidErrors ||
    invalidExtensions ||
    (errors && errors.length > 0)
  ) {
    throw new ClientError(
      {
        body,
        data: envelope?.data,
        errors,
        status: response.status,
        headers: response.headers,
      },
      { query, variables }
    )
  }
  return envelope.data
}

/** A reusable, isolated client; no server request can change another request's auth. */
export function createGraphqlClient(config: GraphqlClientConfig = {}) {
  const endpoint = config.endpoint ?? graphqlUrl
  const csrfUrl = config.csrfUrl ?? csrfCookieUrl(baseUrl)
  const fetcher = config.fetch ?? globalThis.fetch.bind(globalThis)
  const getCookie = config.getCookie ?? readCookie
  const defaultHeaders = new Headers(config.headers)
  if (config.token) defaultHeaders.set('Authorization', `Bearer ${config.token}`)

  function requestHeaders(overrides?: HeadersInit) {
    const headers = new Headers(defaultHeaders)
    new Headers(overrides).forEach((value, key) => headers.set(key, value))
    if (!headers.has('Accept'))
      headers.set('Accept', 'application/graphql-response+json, application/json')
    const token = readXsrfToken(getCookie())
    if (token) headers.set(XSRF_HEADER, token)
    return headers
  }

  /** fetch rejects with TypeError when no response arrives; aborts pass through unchanged. */
  async function send(url: string, init: RequestInit) {
    try {
      return await fetcher(url, init)
    } catch (error) {
      if (error instanceof TypeError) throw new NetworkError({ cause: error })
      throw error
    }
  }

  async function request<TResult, TVariables extends object>(
    options: GraphqlRequestOptions<TResult, TVariables>
  ): Promise<TResult> {
    const { document, signal, onUploadProgress } = options
    signal?.throwIfAborted()
    const { variables, files } = extractFiles(options.variables)
    const query = document.toString()

    async function post(): Promise<Response> {
      signal?.throwIfAborted()
      const headers = requestHeaders(options.headers)
      if (files.size === 0) {
        headers.set('Content-Type', 'application/json')
        return send(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ query, variables }),
          signal,
        })
      }

      const form = new FormData()
      const map = Object.fromEntries(
        [...files.values()].map((paths, index) => [String(index), paths])
      )
      // The multipart specification requires this order for streaming servers.
      form.append('operations', JSON.stringify({ query, variables }))
      form.append('map', JSON.stringify(map))
      let index = 0
      for (const file of files.keys()) form.append(String(index++), file)
      // The browser sets the multipart boundary.
      headers.delete('Content-Type')
      if (onUploadProgress) {
        const { uploadWithProgress } = await import('./upload-with-progress')
        return uploadWithProgress(endpoint, { headers, body: form, signal }, onUploadProgress)
      }
      return send(endpoint, { method: 'POST', credentials: 'include', headers, body: form, signal })
    }

    async function attempt(): Promise<TResult> {
      const response = await post()
      // The document type is the compile-time contract; envelope validation is runtime only.
      return (await readResponse(response, query, variables)) as TResult
    }

    try {
      return await attempt()
    } catch (error) {
      if (!shouldRefreshCsrf(error)) throw error
      signal?.throwIfAborted()
      const refreshed = await send(csrfUrl, { method: 'GET', credentials: 'include', signal })
      if (!refreshed.ok) {
        throw new ClientError(
          {
            body: await refreshed.text(),
            status: refreshed.status,
            headers: refreshed.headers,
          },
          { query, variables }
        )
      }
      // This call is outside the catch, bounding CSRF recovery to one retry.
      return attempt()
    }
  }

  return { request }
}

export function graphqlRequest<TResult, TVariables extends object>(
  options: GraphqlRequestOptions<TResult, TVariables>
): Promise<TResult> {
  return createGraphqlClient().request(options)
}

/** Existing `await graphqlClient({ token })` call sites remain valid. */
export function graphqlClient(options: GraphQLClientOptions = {}) {
  return createGraphqlClient(options)
}
