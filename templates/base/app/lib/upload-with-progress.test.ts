import { afterEach, describe, expect, it, vi } from 'vitest'

import { TypedDocumentString } from '../gql/graphql'
import { ClientError, NetworkError, createGraphqlClient } from './graphql-client'
import { uploadWithProgress } from './upload-with-progress'

type Outcome =
  | { status: number; body?: string; headers?: string; progress?: [number, number, boolean][] }
  | 'error'

/** Answers each send() with the next outcome; 'hang' leaves the request open. */
function fakeXhr(outcomes: (Outcome | 'hang')[]) {
  const sent: FakeXhr[] = []

  class FakeXhr {
    method = ''
    url = ''
    withCredentials = false
    requestHeaders = new Headers()
    body: unknown
    status = 0
    statusText = ''
    responseText = ''
    responseHeaders = ''
    upload: { onprogress: ((event: ProgressEventInit) => void) | null } = { onprogress: null }
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    onabort: (() => void) | null = null

    open(method: string, url: string) {
      this.method = method
      this.url = url
    }
    setRequestHeader(name: string, value: string) {
      this.requestHeaders.set(name, value)
    }
    getAllResponseHeaders() {
      return this.responseHeaders
    }
    abort() {
      queueMicrotask(() => this.onabort?.())
    }
    send(body: unknown) {
      this.body = body
      sent.push(this)
      const outcome = outcomes.shift()
      if (!outcome || outcome === 'hang') return
      queueMicrotask(() => {
        if (outcome === 'error') {
          this.onerror?.()
          return
        }
        for (const [loaded, total, lengthComputable] of outcome.progress ?? [])
          this.upload.onprogress?.({ loaded, total, lengthComputable })
        this.status = outcome.status
        this.responseText = outcome.body ?? ''
        this.responseHeaders = outcome.headers ?? ''
        this.onload?.()
      })
    }
  }

  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  return sent
}

const endpoint = 'https://api.example.test/graphql'
const csrfUrl = 'https://api.example.test/sanctum/csrf-cookie'
const ok = '{"data":{"save":"done"}}'
const document = new TypedDocumentString(
  'mutation Save($input: Input) { save(input: $input) }'
) as unknown as TypedDocumentString<{ save: string }, { input?: unknown }>

afterEach(() => vi.unstubAllGlobals())

describe('uploadWithProgress', () => {
  it('reports progress and resolves with a Response carrying status and headers', async () => {
    const sent = fakeXhr([
      {
        status: 200,
        body: ok,
        headers: 'Content-Type: application/json\r\nX-Trace: trace\r\n',
        progress: [
          [0, 0, false],
          [50, 200, true],
          [200, 200, true],
        ],
      },
    ])
    const onProgress = vi.fn()
    const headers = new Headers({ Accept: 'application/json', 'X-XSRF-TOKEN': 'token' })
    const response = await uploadWithProgress(
      endpoint,
      { headers, body: new FormData() },
      onProgress
    )
    expect(onProgress.mock.calls).toEqual([
      [{ loaded: 50, total: 200, percentage: 25 }],
      [{ loaded: 200, total: 200, percentage: 100 }],
    ])
    expect(response.status).toBe(200)
    expect(response.headers.get('x-trace')).toBe('trace')
    expect(await response.text()).toBe(ok)
    expect(sent[0].method).toBe('POST')
    expect(sent[0].withCredentials).toBe(true)
    expect(sent[0].requestHeaders.get('x-xsrf-token')).toBe('token')
  })

  it('resolves a 204 without a body', async () => {
    fakeXhr([{ status: 204 }])
    const response = await uploadWithProgress(
      endpoint,
      { headers: new Headers(), body: new FormData() },
      vi.fn()
    )
    expect(response.status).toBe(204)
  })

  it('rejects a failed connection with NetworkError', async () => {
    fakeXhr(['error'])
    await expect(
      uploadWithProgress(endpoint, { headers: new Headers(), body: new FormData() }, vi.fn())
    ).rejects.toBeInstanceOf(NetworkError)
  })

  it('aborts the request when the signal fires', async () => {
    fakeXhr(['hang'])
    const controller = new AbortController()
    const upload = uploadWithProgress(
      endpoint,
      { headers: new Headers(), body: new FormData(), signal: controller.signal },
      vi.fn()
    )
    controller.abort()
    await expect(upload).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('never sends when the signal is already aborted', async () => {
    const sent = fakeXhr([{ status: 200, body: ok }])
    const controller = new AbortController()
    controller.abort()
    await expect(
      uploadWithProgress(
        endpoint,
        { headers: new Headers(), body: new FormData(), signal: controller.signal },
        vi.fn()
      )
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(sent).toHaveLength(0)
  })
})

describe('GraphQL uploads with onUploadProgress', () => {
  function client(cookie: () => string = () => '') {
    const fetched: string[] = []
    const fetcher: typeof fetch = async (url) => {
      fetched.push(url instanceof Request ? url.url : url.toString())
      return new Response(null, { status: 204 })
    }
    return {
      fetched,
      client: createGraphqlClient({ endpoint, csrfUrl, fetch: fetcher, getCookie: cookie }),
    }
  }
  const variables = () => ({ input: { file: new File(['a'], 'a.txt') } })

  it('sends uploads through XMLHttpRequest with the multipart order and headers', async () => {
    const sent = fakeXhr([{ status: 200, body: ok, progress: [[1, 2, true]] }])
    const onUploadProgress = vi.fn()
    const { client: graphql, fetched } = client(() => 'XSRF-TOKEN=abc')
    await expect(
      graphql.request({ document, variables: variables(), onUploadProgress })
    ).resolves.toEqual({ save: 'done' })
    expect(fetched).toHaveLength(0)
    expect(onUploadProgress).toHaveBeenCalledWith({ loaded: 1, total: 2, percentage: 50 })
    expect([...(sent[0].body as FormData).keys()]).toEqual(['operations', 'map', '0'])
    expect(sent[0].requestHeaders.get('x-xsrf-token')).toBe('abc')
    expect(sent[0].requestHeaders.has('content-type')).toBe(false)
  })

  it('raises the same ClientError for a failed upload', async () => {
    fakeXhr([{ status: 500, body: '<html>Server Error</html>', headers: 'X-Trace: t\r\n' }])
    const error = await client()
      .client.request({ document, variables: variables(), onUploadProgress: vi.fn() })
      .catch((error) => error)
    expect(error).toBeInstanceOf(ClientError)
    expect(error.response).toMatchObject({ status: 500, body: '<html>Server Error</html>' })
    expect(error.response.headers.get('x-trace')).toBe('t')
    expect(error.message).not.toContain('Server Error')
  })

  it('refreshes CSRF once after a 419 and retries the upload', async () => {
    const sent = fakeXhr([
      { status: 419, body: '{"message":"expired"}' },
      { status: 200, body: ok },
    ])
    const { client: graphql, fetched } = client()
    await expect(
      graphql.request({ document, variables: variables(), onUploadProgress: vi.fn() })
    ).resolves.toEqual({ save: 'done' })
    expect(fetched).toEqual([csrfUrl])
    expect(sent).toHaveLength(2)
  })
})
