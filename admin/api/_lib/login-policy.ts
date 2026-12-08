export const OWNER_EMAIL = 'kingowen2006fyi@gmail.com'
export const COOLDOWN_MS = 15 * 60 * 1000
export const MAX_ATTEMPTS = 3

export function isOwner(user: {
  id: string
  primaryEmailAddressId: string | null
  emailAddresses: {id: string; emailAddress: string; verification: {status: string} | null}[]
  externalAccounts: {provider: string; emailAddress: string}[]
}, ownerId?: string) {
  const email = user.emailAddresses.find((item) => item.id === user.primaryEmailAddressId)
  return (!ownerId || user.id === ownerId) && email?.emailAddress.toLowerCase() === OWNER_EMAIL &&
    email.verification?.status === 'verified' && user.externalAccounts.some((account) =>
      account.provider === 'oauth_google' && account.emailAddress.toLowerCase() === OWNER_EMAIL)
}

export function sessionMatches(data: {sub?: unknown; exp?: unknown; version?: unknown}, google: boolean, now = Date.now()) {
  return typeof data.exp === 'number' && data.exp > now &&
    (google ? data.version === 2 && data.sub === OWNER_EMAIL : data.sub === 'admin' && data.version === undefined)
}
