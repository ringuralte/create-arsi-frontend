import { expect, it } from 'vitest'

import { UpdateProfileDocument } from '~/gql/graphql'
import { graphqlRequest } from '~/lib/graphql-client'

import { assertNoUnhandledRequests } from './server'

it('fails a request no handler answers, naming the operation', async () => {
  await expect(
    graphqlRequest({ document: UpdateProfileDocument, variables: { name: 'Sam' } })
  ).rejects.toThrow()
  expect(() => assertNoUnhandledRequests()).toThrow(
    'POST http://api.test/graphql (UpdateProfile)'
  )
})
