import { graphql } from 'msw/graphql'
import { HttpResponse } from 'msw/http'

import { ViewerDocument } from '~/gql/graphql'
import { graphqlUrl } from '~/lib/base-url'

/** The app's GraphQL endpoint. Handlers take codegen documents, so responses are type-checked. */
export const api = graphql.link(graphqlUrl)

/**
 * Happy-path answers every test starts with. Add the queries most screens send (the viewer,
 * settings, notifications) here once; a test overrides one with `server.use(...)`.
 */
export const handlers = [
  api.query(ViewerDocument, () =>
    HttpResponse.json({
      data: { viewer: { id: '1', name: 'Alex Morgan', email: 'alex@example.com' } },
    })
  ),
]
