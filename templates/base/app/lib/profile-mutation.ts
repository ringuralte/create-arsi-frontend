import type { VariablesOf } from '@graphql-typed-document-node/core'

import { UPDATE_PROFILE } from '../graphql/update-profile'
import { graphqlRequest } from './graphql-client'

// Use as a mutationFn once the example operation matches your backend schema.
// The calling feature owns notifications and targeted query invalidation.
export function updateProfile(variables: VariablesOf<typeof UPDATE_PROFILE>) {
  return graphqlRequest({ document: UPDATE_PROFILE, variables })
}
