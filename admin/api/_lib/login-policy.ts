export const OWNER_EMAIL = 'kingowen2006fyi@gmail.com'
export const OVERRIDE_SUBJECT = 'admin-override'
export const COOLDOWN_MS = 15 * 60 * 1000
export const MAX_ATTEMPTS = 3

export function isOwner(user: {
  id: string
  primaryEmailAddressId: string | null
  emailAddresses: {id: string; emailAddress: string; verification: {status: string} | null}[]
  externalAccounts?: {provider: string; emailAddress: string}[]
}, ownerId?: string, ownerEmail = OWNER_EMAIL) {
  const expectedEmail = ownerEmail.trim().toLowerCase()
  const email = user.emailAddresses.find((item) => item.id === user.primaryEmailAddressId)
  return (!ownerId || user.id === ownerId) &&
    email?.emailAddress.toLowerCase() === expectedEmail &&
    email.verification?.status === 'verified'
}

export function sessionMatches(
  data: {sub?: unknown; exp?: unknown; version?: unknown},
  ownerEmail = OWNER_EMAIL,
  now = Date.now(),
) {
  const expectedEmail = ownerEmail.trim().toLowerCase()
  return typeof data.exp === 'number' && data.exp > now && data.version === 2 &&
    (data.sub === expectedEmail || data.sub === OVERRIDE_SUBJECT)
}
