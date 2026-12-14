import type { CodegenConfig } from '@graphql-codegen/cli'
import { loadEnv } from 'vite'

const env = loadEnv(process.env.NODE_ENV || 'development', process.cwd(), '')

export default {
  schema: process.env.GRAPHQL_SCHEMA || env.GRAPHQL_SCHEMA || './schema.graphql',
  documents: ['app/**/*.{graphql,ts,tsx}', '!app/gql/**'],
  generates: {
    'app/gql/': {
      preset: 'client',
      config: {
        documentMode: 'string',
        useTypeImports: true,
        strictScalars: true,
        scalars: { Date: 'string', DateTime: 'string', Upload: 'File | Blob' },
      },
    },
  },
} satisfies CodegenConfig
