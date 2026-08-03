import type { CodegenConfig } from '@graphql-codegen/cli'
import process from 'node:process'
import { loadEnv } from 'vite'

const env = loadEnv(process.env.NODE_ENV || 'development', process.cwd(), '')

const config: CodegenConfig = {
  schema: env.VITE_BASE_GRAPHQL_URL,
  documents: ['app/**/*.{ts,tsx}'],
  ignoreNoDocuments: true,
  generates: {
    'app/gql/': {
      preset: 'client',
      // plugins: ['typescript', 'typescript-operations'],
      config: {
        scalars: {
          DateTime: 'string', // this is required for DateTime scalar to be generated as a type of string since that's what the api usually returns
        },
        useTypeImports: true,
      },
    },
    './schema.graphql': {
      plugins: ['schema-ast'],
      config: {
        includeDirectives: true,
      },
    },
  },
}

export default config
