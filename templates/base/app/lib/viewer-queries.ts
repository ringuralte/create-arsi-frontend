import { queryOptions } from '@tanstack/react-query'

import { ViewerDocument } from '~/gql/graphql'

import { graphqlRequest } from './graphql-client'

export const viewerKeys = {
  all: ['viewer'] as const,
}

// Call useQuery(viewerQueryOptions()) only after configuring your real backend schema.
export function viewerQueryOptions() {
  return queryOptions({
    queryKey: viewerKeys.all,
    queryFn: ({ signal }) => graphqlRequest({ document: ViewerDocument, signal }),
  })
}
