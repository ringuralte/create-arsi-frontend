import { createCookieSessionStorage } from 'react-router'

/**
 * Only the backend token. Roles, names and permissions change on the server, so a copy in the
 * cookie goes stale (and the cookie is signed, not encrypted: its holder can read it). Fetch the
 * viewer with this token when a loader needs them.
 */
interface SessionData {
  token: string
}
interface SessionFlashData {
  error: string
  successMessage: string
}

/** Seven days, when `SESSION_MAX_AGE_MINUTES` is unset. */
export const DEFAULT_SESSION_MAX_AGE_MINUTES = 7 * 24 * 60

/**
 * Import only from server loaders/actions. Create lazily so SPA builds need no secret.
 *
 * - `SESSION_SECRET` signs new cookies. To rotate it, move the current value to
 *   `SESSION_PREVIOUS_SECRET` and set a new `SESSION_SECRET`: cookies signed with either still
 *   read, and each is re-signed with the new one when it is next committed. Clear
 *   `SESSION_PREVIOUS_SECRET` once a full `SESSION_MAX_AGE_MINUTES` has passed.
 * - `SESSION_MAX_AGE_MINUTES` should match the backend token's lifetime (Sanctum's
 *   `expiration`), so the cookie never outlives the token it carries.
 */
export function createSessionStorage() {
  const secret = process.env.SESSION_SECRET
  if (!secret) throw new Error('SESSION_SECRET must be configured before using server sessions')
  const previousSecret = process.env.SESSION_PREVIOUS_SECRET
  return createCookieSessionStorage<SessionData, SessionFlashData>({
    cookie: {
      name: process.env.SESSION_COOKIE_NAME || 'arsi_session',
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: sessionMaxAgeMinutes() * 60,
      secrets: previousSecret ? [secret, previousSecret] : [secret],
      secure: process.env.NODE_ENV === 'production',
    },
  })
}

function sessionMaxAgeMinutes() {
  const value = process.env.SESSION_MAX_AGE_MINUTES
  if (!value) return DEFAULT_SESSION_MAX_AGE_MINUTES
  const minutes = Number(value)
  if (!Number.isInteger(minutes) || minutes <= 0) {
    throw new Error(`SESSION_MAX_AGE_MINUTES must be a whole number of minutes, got "${value}"`)
  }
  return minutes
}
