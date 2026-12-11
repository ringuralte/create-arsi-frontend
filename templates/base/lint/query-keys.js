// Local Oxlint plugin: query keys come from a feature's key factory (see AGENTS.md, Data).
const queriesFile = /-(queries|keys)\.ts$/

export default {
  meta: { name: 'query-keys' },
  rules: {
    'no-inline-query-key': {
      meta: {
        type: 'problem',
        docs: { description: 'Disallow array literal query keys outside *-queries.ts files' },
        messages: { inline: 'Build query keys with a key factory in a *-queries.ts file.' },
        schema: [],
      },
      create(context) {
        if (queriesFile.test(context.filename)) return {}
        return {
          Property(node) {
            if (
              node.key.type === 'Identifier' &&
              node.key.name === 'queryKey' &&
              node.value.type === 'ArrayExpression'
            ) {
              context.report({ node: node.value, messageId: 'inline' })
            }
          },
        }
      },
    },
  },
}
