import { describe, expect, it } from 'vitest'

import { skillRunner, skillSourcesFor } from '../bin/agent-skills.js'

describe('skill sources per scaffold choice', () => {
  it('installs Mantine skills for the Mantine UI', () => {
    expect(skillSourcesFor({ routing: 'tanstack-router', ui: 'mantine' })).toEqual([
      {
        source: 'mantinedev/skills',
        skills: ['mantine-form', 'mantine-combobox', 'mantine-custom-components'],
      },
    ])
  })

  it('installs the shadcn skill for the shadcn UI', () => {
    expect(skillSourcesFor({ routing: 'tanstack-router', ui: 'shadcn-tailwind' })).toEqual([
      { source: 'shadcn-ui/ui', skills: ['shadcn'] },
    ])
  })

  it('adds the React Router skill for every React Router mode', () => {
    for (const routing of ['basic-spa', 'rr-graphql-rq', 'rr-fs-graphql-rq']) {
      expect(skillSourcesFor({ routing, ui: 'tailwind' })).toEqual([
        { source: 'remix-run/react-router', skills: ['react-router'] },
      ])
    }
  })

  it('relies on TanStack Intent for TanStack Router and plain Tailwind', () => {
    expect(skillSourcesFor({ routing: 'tanstack-router', ui: 'tailwind' })).toEqual([])
  })

  it('combines UI and routing sources', () => {
    expect(
      skillSourcesFor({ routing: 'rr-fs-graphql-rq', ui: 'mantine' }).map((entry) => entry.source)
    ).toEqual(['mantinedev/skills', 'remix-run/react-router'])
  })
})

describe('skill runner', () => {
  it.each([
    ['pnpm', ['pnpm', ['dlx', 'skills@latest']]],
    ['npm', ['npx', ['--yes', 'skills@latest']]],
    ['yarn', ['yarn', ['dlx', 'skills@latest']]],
  ])('uses the %s package runner', (packageManager, expected) => {
    expect(skillRunner(packageManager)).toEqual(expected)
  })
})
