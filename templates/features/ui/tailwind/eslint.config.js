import antfu from '@antfu/eslint-config'
import tanstackQuery from '@tanstack/eslint-plugin-query'
import betterTailwind from 'eslint-plugin-better-tailwindcss'

export default antfu(
  {
    react: true,
    formatters: true,
    ignores: [
      '.react-router',
      'app/gql',
      'build',
      'dist',
      '**/README.md',
    ],
  },
  ...tanstackQuery.configs['flat/recommended'],
  {
    plugins: {
      'better-tailwindcss': betterTailwind,
      '@tanstack/query': tanstackQuery,
    },
    rules: {
      ...betterTailwind.configs.recommended.rules,
      'eslint-comments/no-unlimited-disable': 'off',
      'better-tailwindcss/no-unknown-classes': 'off',
      'better-tailwindcss/no-unregistered-classes': 'off',
    },
    settings: {
      'better-tailwindcss': {
        entryPoint: 'app/app.css',
      },
    },
  },
)
