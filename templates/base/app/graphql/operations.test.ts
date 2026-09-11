import { getOperationAST } from 'graphql'
import { expect, it } from 'vitest'

import { ViewerDocument } from '../gql/graphql'
import { UPDATE_PROFILE } from './update-profile'

it('ships usable documents from both GraphQL files and TypeScript-tagged operations', () => {
  expect(getOperationAST(ViewerDocument)?.operation).toBe('query')
  // A missing codegen glob or a reformatted tagged string returns {}, not a document.
  expect(getOperationAST(UPDATE_PROFILE)?.operation).toBe('mutation')
  expect(
    getOperationAST(UPDATE_PROFILE)?.variableDefinitions?.map(
      (variable) => variable.variable.name.value
    )
  ).toEqual(['name', 'avatar'])
})
