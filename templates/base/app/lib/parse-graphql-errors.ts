import { ClientError } from 'graphql-request'

export function parseGraphqlErrors(error: unknown): string[] {
  if (error instanceof ClientError) {
    const messages = (error.response.errors ?? []).flatMap((entry) => {
      const validation = entry.extensions?.validation
      if (validation && typeof validation === 'object') {
        const fieldMessages = Object.values(validation).flatMap((value) =>
          Array.isArray(value)
            ? value.filter((message): message is string => typeof message === 'string')
            : []
        )
        if (fieldMessages.length) return fieldMessages
      }
      return [entry.message]
    })
    if (messages.length) return messages
  }
  return [error instanceof Error ? error.message : 'An unexpected error occurred.']
}
