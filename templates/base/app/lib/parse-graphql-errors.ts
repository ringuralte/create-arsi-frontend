import { ClientError } from 'graphql-request'

import { validationMessages } from './backend/laravel'

/** Messages to show the user: field validation messages when the backend sent them. */
export function parseGraphqlErrors(error: unknown): string[] {
  if (error instanceof ClientError) {
    const messages = (error.response.errors ?? []).flatMap((entry) => {
      const fieldMessages = validationMessages(entry)
      return fieldMessages.length ? fieldMessages : [entry.message]
    })
    if (messages.length) return messages
  }
  return [error instanceof Error ? error.message : 'An unexpected error occurred.']
}
