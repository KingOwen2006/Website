import type {IncomingMessage, ServerResponse} from 'node:http'

const profile = 'https://api.fxtwitter.com/2/profile/id:1977344238292455425'
const freshMs = 120_000
const staleMs = 600_000

// Only public posts from this account are cached; no cookies or credentials reach FxTwitter.
export function createPublicFeed(fetcher: typeof fetch = fetch, now = Date.now) {
  const cache = new Map<string, {body: string; savedAt: number}>()
  const pending = new Map<string, Promise<string>>()
  return async (req: IncomingMessage, res: ServerResponse) => {
    const send = (status: number, body: string, stale = false) => {
      res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': status === 200 ? `public, max-age=30, s-maxage=${stale ? 15 : 120}, stale-while-revalidate=600` : 'no-store',
        'X-Content-Type-Options': 'nosniff'})
      res.end(body)
    }
    if (req.method !== 'GET') {res.setHeader('Allow', 'GET'); send(405, '{"error":"Method not allowed"}'); return}
    const params = new URL(req.url || '/', 'https://kingowen.fyi').searchParams
    const kind = params.get('kind') || 'timeline'
    const cursor = params.get('cursor') || ''
    if (!['timeline', 'profile'].includes(kind) || cursor.length > 2048 || /[\x00-\x1f]/.test(cursor) ||
        [...params.keys()].some(key => !['kind', 'cursor'].includes(key)) || (kind === 'profile' && cursor)) {
      send(400, '{"error":"Invalid feed request"}'); return
    }
    const key = `${kind}:${cursor}`
    const cached = cache.get(key)
    if (cached && now() - cached.savedAt < freshMs) {send(200, cached.body); return}
    try {
      let request = pending.get(key)
      if (!request) {
        if (pending.size >= 24) {send(503, '{"error":"Feed is busy. Please retry shortly."}'); return}
        const url = new URL(kind === 'profile' ? profile : `${profile}/statuses`)
        if (kind === 'timeline') {
          url.searchParams.set('count', cursor ? '100' : '40')
          if (cursor) url.searchParams.set('cursor', cursor)
        }
        request = (async () => {
          const signal = AbortSignal.timeout(8500)
          const options = {credentials: 'omit' as const, signal}
          // Retry one transient upstream failure within the original timeout budget.
          let response: Response | undefined
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              response = await fetcher(url, options)
              if (response.status < 500 || attempt === 1 || signal.aborted) break
            } catch (error) {if (attempt === 1 || signal.aborted) throw error}
          }
          if (!response) throw new Error('FxTwitter unavailable')
          if (kind === 'timeline' && [204, 404].includes(response.status)) return '{"results":[]}'
          if (!response.ok) throw new Error('FxTwitter unavailable')
          const value: unknown = await response.json()
          if (!value || typeof value !== 'object' ||
              (kind === 'timeline' ? !Array.isArray((value as {results?: unknown}).results) : !('user' in value))) {
            throw new Error('Invalid FxTwitter response')
          }
          return JSON.stringify(value)
        })().then(body => {
          cache.delete(key)
          cache.set(key, {body, savedAt: now()})
          while (cache.size > 24) cache.delete(cache.keys().next().value!)
          return body
        }).finally(() => {pending.delete(key)})
        pending.set(key, request)
      }
      send(200, await request)
    } catch {
      if (cached && now() - cached.savedAt < freshMs + staleMs) send(200, cached.body, true)
      else send(502, '{"error":"The feed is temporarily unavailable."}')
    }
  }
}

export const handlePublicFeed = createPublicFeed()
