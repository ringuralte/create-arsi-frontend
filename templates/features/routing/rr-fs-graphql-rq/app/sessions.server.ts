import { createCookieSessionStorage } from 'react-router'

interface SessionData {
  token: string
  role: string
}
interface SessionFlashData {
  error: string
  successMessage: string
}

// Import only from server loaders/actions. Create lazily so SPA builds need no secret.
export function createSessionStorage() {
  const secret = process.env.SESSION_SECRET
  if (!secret) throw new Error('SESSION_SECRET must be configured before using server sessions')
  return createCookieSessionStorage<SessionData, SessionFlashData>({
    cookie: {
      name: process.env.SESSION_COOKIE_NAME || 'arsi_session',
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secrets: [secret],
      secure: process.env.NODE_ENV === 'production',
    },
  })
}
