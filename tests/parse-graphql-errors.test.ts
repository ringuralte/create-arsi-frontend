import { GraphQLError } from 'graphql'
import { expect, it } from 'vitest'

import { ClientError, NetworkError } from '../templates/base/app/lib/client-error'
import {
  parseGraphqlErrors,
  transportErrorMessages,
} from '../templates/base/app/lib/parse-graphql-errors'

function validationError(validation: Record<string, unknown>) {
  return new ClientError(
    {
      body: '',
      status: 200,
      headers: new Headers(),
      errors: [new GraphQLError('Validation failed', { extensions: { validation } })],
    },
    { query: 'mutation Save { save }' }
  )
}

it('extracts field validation messages without including the request dump', () => {
  expect(
    parseGraphqlErrors(validationError({ email: ['Invalid email'], name: ['Name required'] }))
  ).toEqual(['Invalid email', 'Name required'])
})

it('preserves the GraphQL message when the validation extension has no usable messages', () => {
  expect(parseGraphqlErrors(validationError({ email: [] }))).toEqual(['Validation failed'])
  expect(parseGraphqlErrors(validationError({ email: 123 }))).toEqual(['Validation failed'])
})

it('handles ordinary errors and unknown thrown values', () => {
  expect(parseGraphqlErrors(new Error('Network unavailable'))).toEqual(['Network unavailable'])
  expect(parseGraphqlErrors(null)).toEqual(['An unexpected error occurred.'])
})

function httpError(status: number, body = '<!DOCTYPE html><title>Error</title> stack trace') {
  return new ClientError(
    { body, status, headers: new Headers() },
    { query: 'mutation Login { login }', variables: { email: 'a@b.c', password: 'secret' } }
  )
}

it.each([
  [401, transportErrorMessages.signIn],
  [419, transportErrorMessages.pageExpired],
  [403, transportErrorMessages.forbidden],
  [429, transportErrorMessages.tooManyRequests],
  [503, transportErrorMessages.unavailable],
  [500, transportErrorMessages.server],
  [502, transportErrorMessages.server],
  [200, transportErrorMessages.unexpected],
  [400, transportErrorMessages.unexpected],
])('shows a fixed message for HTTP %i without the request or the body', (status, message) => {
  const [shown] = parseGraphqlErrors(httpError(status))
  expect(shown).toBe(message)
  expect(shown).not.toContain('secret')
  expect(shown).not.toContain('stack trace')
})

it('tells the user to check the connection when no response came back', () => {
  expect(parseGraphqlErrors(new NetworkError())).toEqual([transportErrorMessages.network])
})
