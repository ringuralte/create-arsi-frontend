import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createSessionStorage, DEFAULT_SESSION_MAX_AGE_MINUTES } from './sessions.server'

async function signIn(token = 'token-1') {
  const { getSession, commitSession } = createSessionStorage()
  const session = await getSession()
  session.set('token', token)
  return commitSession(session)
}

async function readToken(setCookie: string) {
  const { getSession } = createSessionStorage()
  const session = await getSession(setCookie.split(';')[0])
  return session.get('token')
}

describe('createSessionStorage', () => {
  beforeEach(() => {
    vi.stubEnv('SESSION_SECRET', 'secret-new')
    vi.stubEnv('SESSION_PREVIOUS_SECRET', '')
    vi.stubEnv('SESSION_MAX_AGE_MINUTES', '')
    vi.stubEnv('SESSION_COOKIE_NAME', '')
    vi.stubEnv('NODE_ENV', 'test')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('needs a secret', () => {
    vi.stubEnv('SESSION_SECRET', '')
    expect(() => createSessionStorage()).toThrow('SESSION_SECRET must be configured')
  })

  it('writes an httpOnly, lax cookie that lasts seven days by default', async () => {
    const cookie = await signIn()
    expect(cookie).toMatch(/^arsi_session=/)
    expect(cookie).toContain(`Max-Age=${DEFAULT_SESSION_MAX_AGE_MINUTES * 60}`)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).not.toContain('Secure')
    expect(await readToken(cookie)).toBe('token-1')
  })

  it('marks the cookie Secure in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(await signIn()).toContain('Secure')
  })

  it('takes its lifetime from SESSION_MAX_AGE_MINUTES', async () => {
    vi.stubEnv('SESSION_MAX_AGE_MINUTES', '90')
    expect(await signIn()).toContain('Max-Age=5400')
  })

  it.each(['0', '-5', '1.5', 'week'])('rejects SESSION_MAX_AGE_MINUTES=%s', (value) => {
    vi.stubEnv('SESSION_MAX_AGE_MINUTES', value)
    expect(() => createSessionStorage()).toThrow(`got "${value}"`)
  })

  it('ignores a cookie that was changed or signed with another secret', async () => {
    const cookie = await signIn()
    const [pair] = cookie.split(';')
    const [name, value] = pair.split('=')
    const changed = value[5] === 'A' ? 'B' : 'A'
    const tampered = `${name}=${value.slice(0, 5)}${changed}${value.slice(6)}`
    expect(await readToken(tampered)).toBeUndefined()

    vi.stubEnv('SESSION_SECRET', 'someone-else')
    expect(await readToken(cookie)).toBeUndefined()
  })

  it('keeps sessions signed with the previous secret during a rotation', async () => {
    vi.stubEnv('SESSION_SECRET', 'secret-old')
    const oldCookie = await signIn('token-old')

    vi.stubEnv('SESSION_SECRET', 'secret-new')
    expect(await readToken(oldCookie)).toBeUndefined()
    vi.stubEnv('SESSION_PREVIOUS_SECRET', 'secret-old')
    expect(await readToken(oldCookie)).toBe('token-old')

    // Committed again, it is signed with the new secret alone.
    const { getSession, commitSession } = createSessionStorage()
    const resigned = await commitSession(await getSession(oldCookie.split(';')[0]))
    vi.stubEnv('SESSION_PREVIOUS_SECRET', '')
    expect(await readToken(resigned)).toBe('token-old')
  })
})
