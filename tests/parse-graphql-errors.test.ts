import { GraphQLError } from 'graphql'
import { expect, it } from 'vitest'

import { ClientError } from '../templates/base/app/lib/client-error'
import { parseGraphqlErrors } from '../templates/base/app/lib/parse-graphql-errors'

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
