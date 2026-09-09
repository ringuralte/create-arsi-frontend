import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import { print } from 'graphql'
import type { GraphQLResponse } from 'graphql-request'
import { ClientError, GraphQLClient } from 'graphql-request'

import { baseUrl, graphqlUrl } from './base-url'

// Codegen represents no variables with an index signature, so keyof is insufficient.
export type GraphqlRequestOptions<TResult, TVariables extends object> = (Record<
  never,
  never
> extends TVariables
  ? { variables?: TVariables }
  : { variables: TVariables }) & {
  document: TypedDocumentNode<TResult, TVariables>
  signal?: AbortSignal
  headers?: HeadersInit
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

function xsrfToken(cookie: string) {
  const value = cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('XSRF-TOKEN='))
    ?.slice(11)
  if (!value) return undefined
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function parseEnvelope(body: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(body)
    return isObject(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function responseErrors(value: unknown): GraphQLResponse['errors'] {
  if (!Array.isArray(value)) return undefined
  return value.filter(
    (error): error is NonNullable<GraphQLResponse['errors']>[number] =>
      isObject(error) && typeof error.message === 'string'
  )
}

/** Keep transport errors compatible with graphql-request's cache/error handlers. */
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
  const csrfUrl = config.csrfUrl ?? `${baseUrl.replace(/\/$/, '')}/sanctum/csrf-cookie`
  const fetcher = config.fetch ?? globalThis.fetch.bind(globalThis)
  const getCookie = config.getCookie ?? readCookie
  const defaultHeaders = new Headers(config.headers)
  if (config.token) defaultHeaders.set('Authorization', `Bearer ${config.token}`)

  function requestHeaders(overrides?: HeadersInit) {
    const headers = new Headers(defaultHeaders)
    new Headers(overrides).forEach((value, key) => headers.set(key, value))
    if (!headers.has('Accept'))
      headers.set('Accept', 'application/graphql-response+json, application/json')
    const token = xsrfToken(getCookie())
    if (token) headers.set('X-XSRF-TOKEN', token)
    return headers
  }

  async function request<TResult, TVariables extends object>(
    options: GraphqlRequestOptions<TResult, TVariables>
  ): Promise<TResult> {
    const { document, signal } = options
    signal?.throwIfAborted()
    const { variables, files } = extractFiles(options.variables)
    const query = print(document)

    async function send(): Promise<TResult> {
      signal?.throwIfAborted()
      const headers = requestHeaders(options.headers)
      if (files.size === 0) {
        const client = new GraphQLClient(endpoint, {
          credentials: 'include',
          fetch: async (url, init) => {
            const response = await fetcher(url, init)
            // graphql-request throws parse errors for some malformed 2xx bodies.
            // Validate first so both transports expose the same ClientError shape.
            await readResponse(response.clone(), query, variables)
            // The envelope is verified JSON even when a proxy labels it text/plain.
            // graphql-request chooses its parser from Content-Type, unlike uploads.
            const responseHeaders = new Headers(response.headers)
            responseHeaders.set('Content-Type', 'application/json')
            return new Response(response.body, {
              status: response.status,
              statusText: response.statusText,
              headers: responseHeaders,
            })
          },
        })
        return client.request<TResult>({ document, variables, signal, requestHeaders: headers })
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
      headers.delete('Content-Type')
      const response = await fetcher(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: form,
        signal,
      })
      // TypedDocumentNode is the compile-time contract; envelope validation is runtime only.
      return (await readResponse(response, query, variables)) as TResult
    }

    try {
      return await send()
    } catch (error) {
      if (!(error instanceof ClientError) || error.response.status !== 419) throw error
      signal?.throwIfAborted()
      const refreshed = await fetcher(csrfUrl, { method: 'GET', credentials: 'include', signal })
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
      return send()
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
