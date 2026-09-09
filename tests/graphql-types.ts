import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import {
  createGraphqlClient,
  graphqlClient,
  graphqlRequest,
} from '../templates/base/app/lib/graphql-client'

declare const empty: TypedDocumentNode<{ count: number }, { [key: string]: never }>
declare const optional: TypedDocumentNode<{ name: string }, { search?: string | null }>
declare const required: TypedDocumentNode<{ id: string }, { id: string }>

const count: Promise<{ count: number }> = graphqlRequest({ document: empty })
const optionalResult: Promise<{ name: string }> = graphqlRequest({ document: optional })
graphqlRequest({ document: optional, variables: { search: 'name' } })
const requiredResult: Promise<{ id: string }> = graphqlRequest({
  document: required,
  variables: { id: '1' },
})
// @ts-expect-error Required document variables cannot be omitted.
graphqlRequest({ document: required })
// @ts-expect-error Required fields cannot be omitted.
graphqlRequest({ document: required, variables: {} })
// @ts-expect-error The variable type is inferred from the document.
graphqlRequest({ document: required, variables: { id: 1 } })
// @ts-expect-error Empty operations reject extra variable values.
graphqlRequest({ document: empty, variables: { extra: 'x' } })
// @ts-expect-error Results retain the document's result type.
const wrong: Promise<{ count: string }> = graphqlRequest({ document: empty })

const factory = createGraphqlClient()
const factoryResult: Promise<{ count: number }> = factory.request({ document: empty })
// @ts-expect-error Factory requests retain required-variable checking.
factory.request({ document: required })
const legacy = await graphqlClient({ token: 'request-scoped' })
const legacyResult: Promise<{ id: string }> = legacy.request({
  document: required,
  variables: { id: '1' },
})
// @ts-expect-error Legacy requests retain required-variable checking.
legacy.request({ document: required })

void [count, optionalResult, requiredResult, wrong, factoryResult, legacyResult]
