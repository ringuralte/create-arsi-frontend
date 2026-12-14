/** One entry of a GraphQL response's `errors` array. */
export interface GraphqlErrorEntry {
  readonly message: string
  readonly locations?: readonly { readonly line: number; readonly column: number }[]
  readonly path?: readonly (string | number)[]
  readonly extensions?: Readonly<Record<string, unknown>>
}

export interface ClientErrorResponse {
  status: number
  headers: Headers
  /** The raw response body. Log it if needed; never show it to users. */
  body: string
  data?: unknown
  errors?: readonly GraphqlErrorEntry[]
}

export interface ClientErrorRequest {
  query: string
  /** May hold passwords or tokens. Never put it in a message or a log. */
  variables?: object
}

function clientErrorMessage({ status, errors }: ClientErrorResponse) {
  const first = errors?.[0]?.message
  return first ?? `GraphQL request failed (HTTP ${status})`
}

/**
 * An HTTP or GraphQL failure, or a malformed response envelope. The fields keep the shape of
 * graphql-request's ClientError, so code that reads `response.status` or `response.errors`
 * needs only a new import. Unlike graphql-request, `message` never contains the request
 * variables or the response body.
 */
export class ClientError extends Error {
  override name = 'ClientError'
  readonly response: ClientErrorResponse
  readonly request: ClientErrorRequest

  constructor(response: ClientErrorResponse, request: ClientErrorRequest) {
    super(clientErrorMessage(response))
    this.response = response
    this.request = request
  }
}

/**
 * The request never reached the server or no response came back (offline, DNS, CORS). Kept
 * apart from programming errors, which also surface as `TypeError`, so only this is retried.
 */
export class NetworkError extends Error {
  override name = 'NetworkError'

  constructor(options?: { cause?: unknown }) {
    super('Network request failed', options)
  }
}
