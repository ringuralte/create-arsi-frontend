import type { QueryClient } from '@tanstack/react-query'

/**
 * Forgets everything cached for the signed-in user. Call it after sign-out, and when the server
 * reports that the session has ended, before anyone else can sign in on the same tab.
 *
 * Requests still in flight are cancelled first, so a late answer for the previous user cannot
 * land in the cache after it was cleared.
 * @example
 * await signOut()
 * await clearIdentity(queryClient)
 * navigate('/login')
 */
export async function clearIdentity(queryClient: QueryClient) {
  await queryClient.cancelQueries()
  queryClient.clear()
}
