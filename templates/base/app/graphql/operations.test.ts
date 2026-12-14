import { getOperationAST, parse } from 'graphql'
import { expect, it } from 'vitest'

import { ViewerDocument } from '../gql/graphql'
import { UPDATE_PROFILE } from './update-profile'

// Codegen emits typed strings (documentMode: 'string'); parse them to inspect the operation.
const operation = (document: { toString(): string }) => getOperationAST(parse(String(document)))

it('ships usable documents from both GraphQL files and TypeScript-tagged operations', () => {
  expect(operation(ViewerDocument)?.operation).toBe('query')
  // A missing codegen glob or a reformatted tagged string returns {}, not a document.
  expect(operation(UPDATE_PROFILE)?.operation).toBe('mutation')
  expect(
    operation(UPDATE_PROFILE)?.variableDefinitions?.map(
      (variable) => variable.variable.name.value
    )
  ).toEqual(['name', 'avatar'])
})
