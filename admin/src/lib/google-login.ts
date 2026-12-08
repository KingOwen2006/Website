import type {Clerk} from '@clerk/clerk-js'

let pending: Promise<Clerk> | undefined
export function loadGoogleLogin(publishableKey: string) {
  pending ??= import('@clerk/clerk-js').then(async ({Clerk}) => {
    const clerk = new Clerk(publishableKey)
    await clerk.load()
    return clerk
  }).catch((error: unknown) => {pending = undefined; throw error})
  return pending
}

export async function googleLogin(publishableKey: string, callback: boolean) {
  const clerk = await loadGoogleLogin(publishableKey)
  const loginUrl = new URL(`${import.meta.env.BASE_URL}login`, window.location.origin)
  if (callback) {
    await clerk.handleRedirectCallback({signInFallbackRedirectUrl: `${loginUrl}?googleComplete=1`, signUpFallbackRedirectUrl: `${loginUrl}?googleComplete=1`})
    return null
  }
  if (clerk.session) return clerk.session.getToken({skipCache: true})
  if (!clerk.client) throw new Error('Google sign-in could not load. Please try again.')
  await clerk.client.signIn.authenticateWithRedirect({strategy: 'oauth_google', redirectUrl: `${loginUrl}?googleCallback=1`, redirectUrlComplete: `${loginUrl}?googleComplete=1`})
  return null
}
