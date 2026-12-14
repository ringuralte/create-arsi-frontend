import { describe, expect, it } from 'vitest'

import { findOutdated, findPinnedTools } from '../scripts/check-versions.mjs'

const now = new Date('2026-12-11T12:00:00Z')
const hoursAgo = (hours) => new Date(now.getTime() - hours * 3_600_000).toISOString()
const file = 'templates/base/package.json'

function check(range, latest, publishedHoursAgo = 48) {
  return findOutdated(
    [{ file, dependencies: { a: range } }],
    { a: { latest, published: hoursAgo(publishedHoursAgo) } },
    now
  )
}

describe('findOutdated', () => {
  it('skips a range already at latest', () => {
    expect(check('^1.2.3', '1.2.3')).toEqual([])
  })

  it('reports a caret range behind latest', () => {
    expect(check('^1.2.3', '1.2.4', 30)).toEqual([
      {
        name: 'a',
        range: '^1.2.3',
        latest: '1.2.4',
        file,
        ageHours: 30,
        tooNew: false,
        major: false,
      },
    ])
  })

  it('flags a release younger than a day', () => {
    expect(check('^1.2.3', '1.2.4', 5)[0].tooNew).toBe(true)
  })

  it('compares prereleases', () => {
    const rows = check('^7.1.0-rc.2', '7.1.0-rc.3')
    expect(rows).toHaveLength(1)
    expect(rows[0].major).toBe(false)
  })

  it('flags majors, including 0.x minors', () => {
    expect(check('^16.14.2', '17.1.0')[0].major).toBe(true)
    expect(check('^0.81.0', '0.82.0')[0].major).toBe(true)
    expect(check('^0.81.0', '0.81.1')[0].major).toBe(false)
  })

  it('sorts rows by name, then file', () => {
    const registry = {
      a: { latest: '2.0.1', published: hoursAgo(48) },
      b: { latest: '1.0.1', published: hoursAgo(48) },
    }
    const rows = findOutdated(
      [
        { file: 'z/package.json', dependencies: { b: '^1.0.0', a: '^2.0.0' } },
        { file: 'package.json', dependencies: { a: '^2.0.0' } },
      ],
      registry,
      now
    )
    expect(rows.map((row) => `${row.name} ${row.file}`)).toEqual([
      'a package.json',
      'a z/package.json',
      'b z/package.json',
    ])
  })
})

describe('findPinnedTools', () => {
  it('reads exact package pins from commands and config', () => {
    const text = [
      "export const skillsPackage = 'skills@1.10.1'",
      '"args": ["@playwright/mcp@0.0.87"]',
      'Run `npx @tanstack/intent@0.5.7 list`.',
    ].join('\n')
    expect(findPinnedTools('x', text)).toEqual({
      file: 'x',
      dependencies: { skills: '1.10.1', '@playwright/mcp': '0.0.87', '@tanstack/intent': '0.5.7' },
    })
  })

  it('ignores @latest, ranges and email addresses', () => {
    const text = 'npx shadcn@latest, react@^19.2.0, someone@example.com, npx --no-install shadcn'
    expect(findPinnedTools('x', text).dependencies).toEqual({})
  })

  it('feeds pins into the outdated report', () => {
    const rows = findOutdated(
      [findPinnedTools('.mcp.json', '["@playwright/mcp@0.0.86"]')],
      { '@playwright/mcp': { latest: '0.0.87', published: hoursAgo(48) } },
      now
    )
    expect(rows.map((row) => `${row.name} ${row.range} ${row.latest}`)).toEqual([
      '@playwright/mcp 0.0.86 0.0.87',
    ])
  })
})
