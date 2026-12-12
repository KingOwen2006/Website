import test from 'node:test'
import assert from 'node:assert/strict'
import type {IncomingMessage, ServerResponse} from 'node:http'
import {createPublicFeed} from '../server/public-feed'

function request(handler: ReturnType<typeof createPublicFeed>, url = '/api/feed', method = 'GET') {
  const headers = new Map<string, unknown>()
  let status = 0
  let body = ''
  const res = {setHeader(name: string, value: unknown) {headers.set(name, value)},
    writeHead(code: number, values: Record<string, unknown>) {status = code; Object.entries(values).forEach(([key,value]) => headers.set(key,value))},
    end(value: string) {body = value}} as unknown as ServerResponse
  return handler({url, method} as IncomingMessage, res).then(() => ({status, body, headers}))
}

test('public feed coalesces upstream requests and caches successful pages', async () => {
  let calls = 0
  let finish!: () => void
  const gate = new Promise<void>(resolve => {finish = resolve})
  const handler = createPublicFeed(async (_url, options) => {
    calls++
    assert.equal(options?.credentials, 'omit')
    assert.equal(options?.headers, undefined)
    await gate
    return Response.json({results: [{id: '123'}]})
  })
  const first = request(handler)
  const second = request(handler)
  finish()
  const results = await Promise.all([first, second, request(handler)])
  assert.equal(calls, 1)
  assert.ok(results.every(result => result.status === 200))
  assert.match(String(results[0].headers.get('Cache-Control')), /s-maxage=120/)
})

test('upstream outages retain last successful posts beyond the freshness window', async () => {
  let now = 0
  let unavailable = false
  const handler = createPublicFeed(async () => {
    if (unavailable) throw new Error('offline')
    return Response.json({results: [{id: '123'}]})
  }, () => now)
  await request(handler)
  unavailable = true
  now = 120001
  const stale = await request(handler)
  assert.equal(stale.status, 200)
  assert.match(stale.body, /123/)
  now = 720001
  const expired = await request(handler)
  assert.equal(expired.status, 200)
  assert.equal(JSON.parse(expired.body).fallback, true)
  assert.match(expired.body, /123/)
})

test('feed endpoint restricts upstream URLs and keeps cursors in query parameters', async () => {
  const urls: string[] = []
  const handler = createPublicFeed(async url => {urls.push(String(url)); return Response.json({results: []})})
  assert.equal((await request(handler, '/api/feed?kind=other')).status, 400)
  assert.equal((await request(handler, '/api/feed?url=https://evil.example')).status, 400)
  assert.equal((await request(handler, '/api/feed', 'POST')).status, 405)
  assert.equal(urls.length, 0)
  await request(handler, '/api/feed?cursor=opaque%2Fvalue%3D')
  const url = new URL(urls[0])
  assert.equal(url.origin, 'https://api.fxtwitter.com')
  assert.equal(url.searchParams.get('cursor'), 'opaque/value=')
  assert.equal(url.searchParams.get('count'), '100')
})

test('one transient FxTwitter error is retried without forwarding credentials', async () => {
  let calls = 0
  const signals: (AbortSignal | null | undefined)[] = []
  const handler = createPublicFeed(async (_url, options) => {
    signals.push(options?.signal)
    return ++calls === 1 ? new Response('Unavailable', {status: 503}) : Response.json({results: []})
  })
  assert.equal((await request(handler)).status, 200)
  assert.equal(calls, 2)
  assert.equal(signals[0], signals[1], 'retry shares the original timeout budget')
})

test('browser reuses concurrent feed requests, older pages and follower counts', async t => {
  const storage = new Map<string, string>()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {storage.set(key, value)},
    removeItem: (key: string) => {storage.delete(key)},
  }})
  t.after(() => {if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous); else Reflect.deleteProperty(globalThis, 'sessionStorage')})
  const urls: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: Parameters<typeof fetch>[0]) => {
    const url = String(input)
    urls.push(url)
    return Response.json(url.includes('profile') ? {user: {followers: 389}} : {results: []})
  })
  const {fetchFeedPage, fetchFollowerCount} = await import('../portfolio/src/feed')
  await Promise.all([fetchFeedPage(), fetchFeedPage()])
  await fetchFeedPage()
  await fetchFeedPage('older')
  await fetchFeedPage('older')
  assert.deepEqual(await Promise.all([fetchFollowerCount(), fetchFollowerCount()]), [389,389])
  assert.equal(await fetchFollowerCount(), 389)
  assert.equal(urls.length, 3)
})

test('mixed network and upstream failures never exceed one retry', async () => {
  let calls = 0
  const handler = createPublicFeed(async () => {
    if (++calls === 1) throw new Error('Connection reset')
    return new Response('Unavailable', {status: 503})
  })
  assert.equal((await request(handler)).status, 200)
  assert.equal(calls, 2)
})

test('first visitors get bundled originals and failed pagination never repeats them', async () => {
  const handler = createPublicFeed(async () => {throw new Error('offline')})
  const first = JSON.parse((await request(handler)).body)
  assert.equal(first.fallback, true)
  assert.ok(first.results.length > 0)
  assert.ok(first.results.every((post: {author: {screen_name: string}}) => post.author.screen_name === 'KingOwenFYI'))
  assert.deepEqual(JSON.parse((await request(handler, '/api/feed?cursor=older')).body), {results: [], fallback: true})
})

test('cold instances recover a durable snapshot and save successful refreshes', async () => {
  let saved = false
  const store = {load: async () => ({body: JSON.stringify({results: [{id: '789'}]}), savedAt: 10}),
    save: async () => {saved = true}}
  const handler = createPublicFeed(async () => {throw new Error('offline')}, Date.now, store)
  assert.equal(JSON.parse((await request(handler)).body).results[0].id, '789')
  const refresh = createPublicFeed(async () => Response.json({results: [{id: '456'}]}), Date.now, store)
  await request(refresh)
  assert.equal(saved, true)
})
