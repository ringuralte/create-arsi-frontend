/**
 * What the backend sends for each outcome, as plain Fetch `Response`s. Component tests return
 * these from MSW handlers; the e2e fake API (`e2e/fake-api.ts`) sends the same bodies. Tests name
 * the outcome (`sessionExpired()`), and only this file and `app/lib/backend/` know the backend's
 * shapes. The shapes below are Laravel's: Lighthouse reports errors with HTTP 200.
 */

/** A successful GraphQL result. In handlers prefer `HttpResponse.json({ data })`, which is typed. */
export function graphqlResult(data: unknown) {
  return Response.json({ data })
}

/** An ordinary GraphQL error (any GraphQL server), for example a failed business rule. */
export function graphqlError(message: string, extensions?: Record<string, unknown>) {
  return Response.json({ data: null, errors: [{ message, extensions }] })
}

/** The session expired or never existed: signing in fixes it. */
export function sessionExpired() {
  return graphqlError('Unauthenticated.', { category: 'authentication' })
}

/**
 * Form validation failed. Keys are the input paths the API reports (`'input.email'`), each with
 * one or more messages.
 */
export function validationError(fields: Record<string, string | string[]>) {
  const validation = Object.fromEntries(
    Object.entries(fields).map(([field, messages]) => [field, [messages].flat()])
  )
  return graphqlError('Validation failed.', { category: 'validation', validation })
}

/** Signed in, but not allowed. Must not sign the user out. */
export function forbidden() {
  return Response.json({ message: 'This action is unauthorized.' }, { status: 403 })
}

/** The server failed. */
export function serverError() {
  return Response.json({ message: 'Server Error' }, { status: 500 })
}
