import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEducationData} from '../portfolio/src/education-data'
import {educationQuery, educationUnitQuery} from '../portfolio/src/education-queries'
import {createUnitMedia} from '../portfolio/src/education-media'

test('deep links load listing and post concurrently; opening a preloaded post shares its request', async () => {
  const requests: string[] = []
  let finishListing!: () => void
  let finishPost!: () => void
  const fetcher: typeof fetch = async input => {
    const query = new URL(String(input)).searchParams.get('query')!
    requests.push(query)
    await new Promise<void>(resolve => { if (query === educationQuery) finishListing = resolve; else finishPost = resolve })
    return Response.json({result: query === educationQuery ? [] : {body: [{_type: 'block', children: [{text: 'Hello'}]}]}})
  }
  const loader = createEducationData({endpoint: 'https://example.test/query', cacheKey: 'parallel', fetcher})
  loader.preloadRoute('#post/course/unit/full')
  const listing = loader.listing()
  const post = loader.unit('course', 'unit')
  assert.equal(requests.length, 2, 'both requests start before either resolves')
  assert.equal(loader.unit('course', 'unit'), post, 'in-flight post requests are shared')
  assert.equal(loader.listing(), listing, 'in-flight listing requests are shared')
  finishPost(); finishListing()
  assert.equal((await post).length, 1)
  await listing
  assert.equal((await loader.unit('course', 'unit')).length, 1)
  await loader.listing()
  assert.equal(requests.length, 2, 'fresh memory cache avoids further network requests even without storage')
})

test('failed preloads can retry and invalid routes do not fetch', async () => {
  let calls = 0
  const fetcher: typeof fetch = async () => ++calls === 1 ? new Response('', {status: 503}) : Response.json({result: {body: []}})
  const loader = createEducationData({endpoint: 'https://example.test/query', cacheKey: 'retry', fetcher})
  loader.preloadRoute('#home')
  loader.preloadRoute('#post/course/../../private')
  assert.equal(calls, 0)
  await assert.rejects(loader.unit('course', 'unit'))
  assert.deepEqual(await loader.unit('course', 'unit'), [])
  assert.equal(calls, 2)
})

test('the post query uses chapter references and retains public visibility checks', () => {
  assert.ok(!educationUnitQuery.includes('chapter->slug.current'))
  assert.match(educationUnitQuery, /chapter\._ref in/)
  assert.match(educationUnitQuery, /coalesce\(visibility, "public"\) == "public"/)
  assert.match(educationUnitQuery, /!defined\(trashedAt\)/)
})

test('article images offer smaller Sanity CDN sizes for mobile screens', () => {
  const {figure} = createUnitMedia('project', 'production')
  const html = figure({url: 'https://cdn.sanity.io/images/project/production/example.png'})
  assert.match(html, /srcset=/)
  assert.match(html, /w=320/)
  assert.match(html, /w=1200/)
  assert.match(html, /decoding="async"/)
  assert.equal(figure({url: 'https://evil.test/example.png'}), '')
})
