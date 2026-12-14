import { afterEach, describe, expect, it, vi } from 'vitest'

import { TypedDocumentString } from '../gql/graphql'
import { ClientError, NetworkError, createGraphqlClient, graphqlClient } from './graphql-client'

const query = 'mutation Save($input: Input) { save(input: $input) }'
const document = new TypedDocumentString(query) as unknown as TypedDocumentString<
  { save: string },
  { input?: unknown }
>
const endpoint = 'https://api.example.test/custom/graphql'
const csrfUrl = 'https://api.example.test/sanctum/csrf-cookie'
const ok = () => Response.json({ data: { save: 'done' } })

function requireString(value: unknown): string {
  if (typeof value !== 'string') throw new TypeError('Expected a string request field')
  return value
}

function setup(
  respond: (url: string, init: RequestInit) => Response | Promise<Response> = ok,
  getCookie?: () => string
) {
  const sent: { url: string; init: RequestInit }[] = []
  const fetcher: typeof fetch = async (url, init = {}) => {
    const address = url instanceof Request ? url.url : url.toString()
    sent.push({ url: address, init })
    return respond(address, init)
  }
  return {
    sent,
    fetcher,
    client: createGraphqlClient({ endpoint, csrfUrl, fetch: fetcher, getCookie }),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('GraphQL JSON requests', () => {
  it('POSTs the document string and variables as JSON', async () => {
    const { client, sent } = setup()
    await expect(
      client.request({ document, variables: { input: { title: 'a' } } })
    ).resolves.toEqual({ save: 'done' })
    expect(sent[0].url).toBe(endpoint)
    expect(sent[0].init.method).toBe('POST')
    expect(sent[0].init.credentials).toBe('include')
    const headers = new Headers(sent[0].init.headers)
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('accept')).toBe('application/graphql-response+json, application/json')
    expect(JSON.parse(requireString(sent[0].init.body))).toEqual({
      query,
      variables: { input: { title: 'a' } },
    })
  })

  it('keeps variables and the response body out of the error message', async () => {
    const body = '<!DOCTYPE html><title>Server Error</title> stack trace'
    const { client } = setup(() => new Response(body, { status: 500 }))
    const variables = { input: { email: 'a@b.c', password: 'secret' } }
    const error = await client.request({ document, variables }).catch((error) => error)
    expect(error).toBeInstanceOf(ClientError)
    expect(error.message).toBe('GraphQL request failed (HTTP 500)')
    expect(error.message).not.toContain('secret')
    expect(error.message).not.toContain('stack trace')
    expect(error.response.body).toBe(body)
    expect(error.request).toEqual({ query, variables })
  })

  it("uses the server's first GraphQL error as the message", async () => {
    const { client } = setup(() =>
      Response.json({ data: null, errors: [{ message: 'Denied' }, { message: 'Other' }] })
    )
    await expect(client.request({ document })).rejects.toThrow('Denied')
  })

  it('reports a failed connection as a NetworkError that keeps its cause', async () => {
    const failure = new TypeError('Failed to fetch')
    const { client } = setup(() => {
      throw failure
    })
    const error = await client.request({ document }).catch((error) => error)
    expect(error).toBeInstanceOf(NetworkError)
    expect(error.cause).toBe(failure)
  })
})

describe('GraphQL uploads', () => {
  it('does not mutate nested frozen inputs across repeated submissions', async () => {
    const file = new File(['hello'], 'hello.txt')
    const variables = Object.freeze({ input: Object.freeze({ file }) })
    const { client, sent } = setup()
    await client.request({ document, variables })
    await client.request({ document, variables })
    expect(variables.input.file).toBe(file)
    expect(sent.map(({ init }) => init.body instanceof FormData)).toEqual([true, true])
  })

  it('extracts nested arrays, deduplicates files and sends operations, map, then files', async () => {
    const file = new File(['hello'], 'hello.txt')
    const blob = new Blob(['other'])
    const date = new Date('2026-01-01T00:00:00.000Z')
    const variables = {
      input: [
        { file, again: file },
        { nested: [blob], date },
      ],
    }
    const { client, sent } = setup()
    await expect(client.request({ document, variables })).resolves.toEqual({ save: 'done' })
    const form = sent[0].init.body as FormData
    expect([...form.keys()]).toEqual(['operations', 'map', '0', '1'])
    expect(JSON.parse(requireString(form.get('map')))).toEqual({
      0: ['variables.input.0.file', 'variables.input.0.again'],
      1: ['variables.input.1.nested.0'],
    })
    expect(JSON.parse(requireString(form.get('operations'))).variables).toEqual({
      input: [
        { file: null, again: null },
        { nested: [null], date: '2026-01-01T00:00:00.000Z' },
      ],
    })
    expect(variables.input[0].file).toBe(file)
    expect(variables.input[1].date).toBe(date)
    expect(sent[0].url).toBe(endpoint)
    expect(new Headers(sent[0].init.headers).has('content-type')).toBe(false)
  })

  it('normalizes FileList inputs into arrays without modifying them', async () => {
    class BrowserFileList extends Array<File> {}
    vi.stubGlobal('FileList', BrowserFileList)
    const files = new BrowserFileList(new File(['a'], 'a.txt'), new File(['b'], 'b.txt'))
    const { client, sent } = setup()
    await client.request({ document, variables: { input: { files } } })
    const form = sent[0].init.body as FormData
    expect(JSON.parse(requireString(form.get('operations'))).variables).toEqual({
      input: { files: [null, null] },
    })
    expect(JSON.parse(requireString(form.get('map')))).toEqual({
      0: ['variables.input.files.0'],
      1: ['variables.input.files.1'],
    })
    expect(files[0].name).toBe('a.txt')
  })

  it('rejects cycles clearly while permitting shared non-circular objects', async () => {
    const cyclic: { self?: unknown } = {}
    cyclic.self = cyclic
    const { client, sent } = setup()
    await expect(client.request({ document, variables: { input: cyclic } })).rejects.toThrow(
      /circular|cyclic/i
    )
    expect(sent).toHaveLength(0)
    const shared = { name: 'same' }
    await client.request({ document, variables: { input: [shared, shared] } })
    expect(JSON.parse(requireString(sent[0].init.body)).variables.input).toEqual([
      { name: 'same' },
      { name: 'same' },
    ])
  })
})

describe.each(['json', 'multipart'] as const)('%s response handling', (transport) => {
  function variables() {
    return {
      input: transport === 'multipart' ? { file: new File(['a'], 'a.txt') } : { title: 'a' },
    }
  }

  it.each([
    { status: 503, body: '<html>Unavailable</html>' },
    {
      status: 422,
      body: '{"errors":[{"message":"Invalid input","extensions":{"validation":{"title":["Required"]}}}]}',
    },
    { status: 200, body: '{"data":null,"errors":[{"message":"Denied"}]}' },
    { status: 200, body: 'not json' },
    { status: 200, body: '{}' },
    { status: 200, body: '[]' },
    { status: 200, body: '' },
    { status: 200, body: '{"data":"not an object"}' },
    { status: 200, body: '{"data":[]}' },
    { status: 200, body: '{"data":{"save":"done"},"extensions":[]}' },
    { status: 200, body: '{"data":{"save":"done"},"errors":"bad envelope"}' },
  ])('preserves ClientError status and response for $status $body', async ({ status, body }) => {
    const { client, sent } = setup(
      () =>
        new Response(body, {
          status,
          headers: { 'content-type': 'application/json', 'x-trace': 'trace' },
        })
    )
    const error = await client.request({ document, variables: variables() }).catch((error) => error)
    expect(error).toBeInstanceOf(ClientError)
    expect(error.response.status).toBe(status)
    expect(error.response.body).toBe(body)
    expect(error.response.headers.get('x-trace')).toBe('trace')
    if (status === 422)
      expect(error.response.errors[0].extensions.validation.title).toEqual(['Required'])
    expect(sent).toHaveLength(1)
  })

  it('accepts data with an empty errors array', async () => {
    const { client } = setup(() => Response.json({ data: { save: 'done' }, errors: [] }))
    await expect(client.request({ document, variables: variables() })).resolves.toEqual({
      save: 'done',
    })
  })

  it.each(['text/plain', 'text/html', 'application/json', 'application/graphql-response+json'])(
    'accepts a verified JSON envelope served as %s',
    async (contentType) => {
      const { client } = setup(
        () =>
          new Response('{"data":{"save":"done"}}', {
            headers: { 'content-type': contentType },
          })
      )
      await expect(client.request({ document, variables: variables() })).resolves.toEqual({
        save: 'done',
      })
    }
  )

  it('returns explicit null data consistently', async () => {
    const { client } = setup(() => Response.json({ data: null }))
    await expect(client.request({ document, variables: variables() })).resolves.toBeNull()
  })

  it('refreshes once after 419 and reads the new cookie on retry', async () => {
    let cookie = 'other=yes;XSRF-TOKEN=old%3D'
    let operations = 0
    const { client, sent } = setup(
      (url) => {
        if (url === csrfUrl) {
          cookie = 'XSRF-TOKEN=new%3D'
          return new Response(null, { status: 204 })
        }
        return ++operations === 1 ? Response.json({ message: 'expired' }, { status: 419 }) : ok()
      },
      () => cookie
    )
    const controller = new AbortController()
    const input = variables()
    await expect(
      client.request({ document, variables: input, signal: controller.signal })
    ).resolves.toEqual({ save: 'done' })
    expect(sent.map(({ url }) => url)).toEqual([endpoint, csrfUrl, endpoint])
    expect(new Headers(sent[0].init.headers).get('x-xsrf-token')).toBe('old=')
    expect(new Headers(sent[2].init.headers).get('x-xsrf-token')).toBe('new=')
    expect(
      sent.every(({ init }) => init.signal === controller.signal && init.credentials === 'include')
    ).toBe(true)
    if (transport === 'multipart') expect(input.input).toHaveProperty('file', expect.any(File))
  })

  it('stops after a second 419', async () => {
    const { client, sent } = setup((url) =>
      url === csrfUrl ? new Response(null, { status: 204 }) : Response.json({}, { status: 419 })
    )
    await expect(client.request({ document, variables: variables() })).rejects.toMatchObject({
      response: { status: 419 },
    })
    expect(sent.map(({ url }) => url)).toEqual([endpoint, csrfUrl, endpoint])
  })

  it('checks refresh failures and never resends the operation', async () => {
    const { client, sent } = setup((url) =>
      Response.json({ message: 'failed' }, { status: url === csrfUrl ? 503 : 419 })
    )
    await expect(client.request({ document, variables: variables() })).rejects.toMatchObject({
      response: { status: 503 },
    })
    expect(sent.map(({ url }) => url)).toEqual([endpoint, csrfUrl])
  })

  it('does not refresh or send when already aborted', async () => {
    const { client, sent } = setup()
    const controller = new AbortController()
    controller.abort()
    await expect(
      client.request({ document, variables: variables(), signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(sent).toHaveLength(0)
  })

  it('cancels during refresh without retrying', async () => {
    const controller = new AbortController()
    const { client, sent } = setup((url) => {
      if (url === csrfUrl) {
        controller.abort()
        return new Response(null, { status: 204 })
      }
      return Response.json({}, { status: 419 })
    })
    await expect(
      client.request({ document, variables: variables(), signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(sent.map(({ url }) => url)).toEqual([endpoint, csrfUrl])
  })

  it('propagates network aborts unchanged', async () => {
    const failure = new DOMException('Cancelled', 'AbortError')
    const { client, sent } = setup(() => {
      throw failure
    })
    await expect(client.request({ document, variables: variables() })).rejects.toBe(failure)
    expect(sent).toHaveLength(1)
  })
})

it('keeps concurrent client credentials isolated and honors request Headers', async () => {
  const { sent, fetcher } = setup()
  const first = createGraphqlClient({
    endpoint,
    fetch: fetcher,
    token: 'one',
    headers: { 'X-Tenant': 'first' },
  })
  const second = createGraphqlClient({ endpoint, fetch: fetcher, token: 'two' })
  await Promise.all([
    first.request({ document, headers: new Headers({ 'X-Tenant': 'override' }) }),
    second.request({ document }),
    first.request({
      document,
      variables: { input: { file: new Blob(['a']) } },
      headers: { 'Content-Type': 'application/json' },
    }),
  ])
  expect(sent.map(({ init }) => new Headers(init.headers).get('authorization'))).toEqual([
    'Bearer one',
    'Bearer two',
    'Bearer one',
  ])
  expect(sent.map(({ init }) => new Headers(init.headers).get('x-tenant'))).toEqual([
    'override',
    null,
    'first',
  ])
  expect(new Headers(sent[2].init.headers).has('content-type')).toBe(false)
})

it('reads cookies anew on each request and tolerates malformed cookie encoding', async () => {
  let cookie = 'XSRF-TOKEN=first'
  const { client, sent } = setup(ok, () => cookie)
  await client.request({ document })
  cookie = 'XSRF-TOKEN=second'
  await client.request({ document })
  cookie = 'XSRF-TOKEN=%malformed'
  await client.request({ document })
  expect(sent.map(({ init }) => new Headers(init.headers).get('x-xsrf-token'))).toEqual([
    'first',
    'second',
    '%malformed',
  ])
})

it('retains the legacy client adapter with per-client tokens', async () => {
  const { fetcher, sent } = setup()
  vi.stubGlobal('fetch', fetcher)
  const client = graphqlClient({ token: 'legacy', headers: { 'X-App': 'legacy-app' } })
  await client.request({ document })
  expect(new Headers(sent[0].init.headers).get('authorization')).toBe('Bearer legacy')
  expect(new Headers(sent[0].init.headers).get('x-app')).toBe('legacy-app')
})
