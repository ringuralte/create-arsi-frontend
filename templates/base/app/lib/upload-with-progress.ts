import { NetworkError } from './client-error'

export interface UploadProgress {
  loaded: number
  total: number
  /** 0 to 100, rounded. */
  percentage: number
}

export interface UploadRequest {
  headers: Headers
  body: FormData
  signal?: AbortSignal
}

// The Response constructor rejects a body for these statuses.
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304])

function parseHeaders(raw: string) {
  const headers = new Headers()
  for (const line of raw.trim().split(/[\r\n]+/)) {
    const separator = line.indexOf(':')
    if (separator > 0)
      headers.append(line.slice(0, separator).trim(), line.slice(separator + 1).trim())
  }
  return headers
}

/**
 * POSTs a multipart body with XMLHttpRequest, the only browser API that reports upload
 * progress everywhere. Resolves with a standard Response, so the caller checks it exactly as it
 * checks a fetch response. The GraphQL client loads this module only when a caller passes
 * `onUploadProgress`.
 */
export function uploadWithProgress(
  url: string,
  { headers, body, signal }: UploadRequest,
  onUploadProgress: (progress: UploadProgress) => void
): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }

    const xhr = new XMLHttpRequest()
    const abort = () => xhr.abort()
    const cleanUp = () => signal?.removeEventListener('abort', abort)

    xhr.open('POST', url)
    xhr.withCredentials = true
    headers.forEach((value, name) => xhr.setRequestHeader(name, value))

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return
      const percentage = Math.min(100, Math.round((event.loaded / event.total) * 100))
      onUploadProgress({ loaded: event.loaded, total: event.total, percentage })
    }

    xhr.onload = () => {
      cleanUp()
      const status = xhr.status
      resolve(
        new Response(NULL_BODY_STATUSES.has(status) ? null : xhr.responseText, {
          status,
          statusText: xhr.statusText,
          headers: parseHeaders(xhr.getAllResponseHeaders()),
        })
      )
    }
    xhr.onerror = () => {
      cleanUp()
      reject(new NetworkError())
    }
    xhr.onabort = () => {
      cleanUp()
      reject(signal?.reason ?? new DOMException('The upload was aborted', 'AbortError'))
    }

    signal?.addEventListener('abort', abort, { once: true })
    xhr.send(body)
  })
}
