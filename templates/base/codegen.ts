import type { CodegenConfig } from '@graphql-codegen/cli'
import { loadEnv } from 'vite'

const env = loadEnv(process.env.NODE_ENV || 'development', process.cwd(), '')

export default {
  schema: process.env.GRAPHQL_SCHEMA || env.GRAPHQL_SCHEMA || './schema.graphql',
  documents: ['app/graphql/**/*.graphql'],
  generates: {
    'app/gql/': {
      preset: 'client',
      config: {
        useTypeImports: true,
        strictScalars: true,
        scalars: { DateTime: 'string', Upload: 'File | Blob' },
      },
    },
  },
} satisfies CodegenConfig
