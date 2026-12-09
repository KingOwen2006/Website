// Only resume the basket, never start a payment automatically or accept external redirects.
export function accountReturn(search: string) {
  return new URLSearchParams(search).get('returnTo') === '/shop/?basket=1' ? '/shop/?basket=1' : '/account/'
}
