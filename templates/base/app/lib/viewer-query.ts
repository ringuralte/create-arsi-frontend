import { queryOptions } from '@tanstack/react-query'
import { ViewerDocument } from '~/gql/graphql'
import { graphqlRequest } from './graphql-client'

// Call useQuery(viewerQueryOptions()) only after configuring your real backend schema.
export function viewerQueryOptions() {
  return queryOptions({
    queryKey: ['viewer'],
    queryFn: ({ signal }) => graphqlRequest({ document: ViewerDocument, signal }),
  })
}
