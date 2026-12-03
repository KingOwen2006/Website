import {test, type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import type {ServerResponse} from 'node:http'
import {sessionCache} from '../portfolio/src/session-cache'
import {json} from '../server/shop'

const number = (value: unknown): value is number => typeof value === 'number'
function installStorage(t: TestContext, value: unknown) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {configurable: true, value})
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else Reflect.deleteProperty(globalThis, 'sessionStorage')
  })
}

test('public content caches expire, reject invalid stored values and evict older posts', (t) => {
  let now = 1000
  t.mock.method(Date, 'now', () => now)
  const values = new Map<string, string>()
  installStorage(t, {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
  })
  const cache = sessionCache('public-test', 100, number, 2)
  cache.set('first', 1); cache.set('second', 2); cache.set('third', 3)
  assert.equal(cache.get('first'), undefined)
  assert.equal(sessionCache('public-test', 100, number, 2).get('third'), 3)
  now = 1100
  assert.equal(cache.get('third'), undefined)
  values.set('invalid', JSON.stringify([['bad', {savedAt: now, value: '<script>'}]]))
  assert.equal(sessionCache('invalid', 100, number).get('bad'), undefined)
})

test('blocked browser storage never prevents reading cached content', (t) => {
  installStorage(t, {getItem() {throw new Error('blocked')}, setItem() {throw new Error('full')}})
  const cache = sessionCache('blocked', 1000, number)
  cache.set('post', 42)
  assert.equal(cache.get('post'), 42)
})

test('only successful explicitly public catalog responses may enter the CDN cache', () => {
  const headers: Record<string, string>[] = []
  const response = {writeHead(_status: number, value: Record<string, string>) {headers.push(value)}, end() {}} as unknown as ServerResponse
  json(response, 200, {orders: []})
  json(response, 200, {products: []}, true)
  json(response, 502, {error: 'Unavailable'}, true)
  assert.equal(headers[0]['Cache-Control'], 'no-store')
  assert.match(headers[1]['Cache-Control'], /s-maxage=30/)
  assert.equal(headers[2]['Cache-Control'], 'no-store')
})
