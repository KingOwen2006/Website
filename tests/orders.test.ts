import {test} from 'node:test'
import {createHmac} from 'node:crypto'
import assert from 'node:assert/strict'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openOrderStore} from '../admin/api/_lib/order-store'
import {orderMessage, seal, unseal} from '../admin/api/_lib/order-mail'
import {handleOrders, handleOrderUpdate} from '../admin/api/_lib/orders'
import type {ApiRequest, ApiResponse} from '../admin/api/_lib/http'
import type {Order} from '../admin/shared/orders'

test('delivery notifications are durable, idempotent and feedback is due exactly 48 hours after delivery', () => {
  const directory = mkdtempSync(join(tmpdir(), 'kingowen-orders-'))
  let db = openOrderStore(directory)
  try {
    const now = 100000
    db.register('old', false, now)
    assert.deepEqual(db.jobs('old'), [])
    db.register('new', true, now)
    db.register('new', true, now)
    assert.equal(db.jobs('new').length, 1)
    db.advance('new', 'dispatched', 'https://example.com/track', now + 1)
    db.advance('new', 'out_for_delivery', '', now + 2)
    db.advance('new', 'delivered', '', now + 3)
    db.advance('new', 'delivered', '', now + 4)
    const jobs = db.jobs('new')
    assert.equal(jobs.length, 5)
    assert.equal(jobs.find((job) => job.kind === 'feedback')?.due, now + 3 + 48 * 60 * 60 * 1000)
    assert.equal(db.due(now + 3).some((job) => job.kind === 'feedback'), false)
    assert.throws(() => db.advance('new', 'dispatched', '', now + 5), /backwards/)
    db.mark(jobs[0].id, 'sent', now)
    db.mark(jobs[1].id, 'sending')
    db.close()
    db = openOrderStore(directory)
    assert.equal(db.jobs('new')[0].state, 'sent')
    assert.equal(db.jobs('new')[1].state, 'needs_review')
    assert.equal(db.order('new')?.delivered, now + 3)
    assert.equal(db.due(now + 3 + 48 * 60 * 60 * 1000).some((job) => job.kind === 'feedback'), true)
  } finally { db.close(); rmSync(directory, {recursive: true, force: true}) }
})

test('mail credentials are encrypted and email templates escape product and tracking content', () => {
  process.env.SESSION_SECRET = 'test-only-secret'
  const encrypted = seal('abcd efgh ijkl mnop')
  assert.equal(encrypted.includes('abcd'), false)
  assert.equal(unseal(encrypted), 'abcd efgh ijkl mnop')
  const order: Order = {id: 'test', reference: 'TEST123', created: 0, total: 300, currency: 'gbp', customer: 'Customer', email: 'test@example.com', address: [], items: [{name: '<script>bad</script>', quantity: 2}], status: 'delivered', trackingUrl: 'https://example.com/?a="test"', deliveredAt: 0, emails: []}
  const message = orderMessage(order, 'delivered')
  assert.equal(message.html.includes('<script>'), false)
  assert.match(message.html, /&lt;script&gt;/)
  assert.match(message.html, /&quot;test&quot;/)
  assert.match(orderMessage(order, 'feedback').text, /Reply to this email/)
})

test('unauthenticated orders access returns no customer data and forbids caching', async () => {
  const headers = new Map<string, unknown>()
  let body = ''
  const req = {headers: {}, cookies: {}, method: 'GET'} as ApiRequest
  const res = {setHeader: (key: string, value: unknown) => {headers.set(key, value)}, end: (value: string) => {body = value}, statusCode: 0} as unknown as ApiResponse
  await handleOrders(req, res)
  assert.equal(res.statusCode, 401)
  assert.equal(headers.get('Cache-Control'), 'private, no-store')
  assert.deepEqual(JSON.parse(body), {error: 'Unauthorized'})
})

test('private order API excludes payment data, rejects other shops and blocks cross-origin updates', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'kingowen-order-api-'))
  const oldCwd = process.cwd()
  const originalFetch = globalThis.fetch
  process.chdir(directory)
  process.env.LOCAL_ORDER_ADMIN = 'true'
  process.env.STRIPE_SECRET_KEY = 'rk_test_fake'
  process.env.SESSION_SECRET = 'test-only-secret'
  const payload = Buffer.from(JSON.stringify({exp: Date.now() + 60000})).toString('base64url')
  const cookie = `${payload}.${createHmac('sha256', process.env.SESSION_SECRET).update(payload).digest('base64url')}`
  const session = {id: 'cs_test_example', metadata: {integration: 'kingowen-shop'}, payment_status: 'paid', created: 1, amount_total: 300, currency: 'gbp', customer_details: {email: 'buyer@example.com'}, collected_information: {shipping_details: {name: 'Test Buyer', address: {line1: 'Test street', postal_code: 'TEST', country: 'GB'}}}, payment_method_types: ['card'], payment_intent: 'must-not-leak'}
  globalThis.fetch = async (input) => {
    const url = String(input)
    const result = url.endsWith('/line_items?limit=100') ? {data: [{id: 'li_test', description: 'Coaster', quantity: 2}], has_more: false}
      : url.includes('/sessions?') ? {data: [session, {...session, id: 'cs_test_other', metadata: {integration: 'other-shop'}}], has_more: false}
      : session
    return new Response(JSON.stringify(result), {status: 200})
  }
  function response() {
    let body = ''
    const res = {setHeader() {}, end(value: string) {body = value}, statusCode: 0} as unknown as ApiResponse
    return {res, result: () => JSON.parse(body) as Record<string, unknown>}
  }
  function request(method: string, origin = 'http://127.0.0.1:3333') {
    return {headers: {host: '127.0.0.1:3333', origin}, cookies: {ko_admin_session: cookie}, socket: {remoteAddress: '127.0.0.1'}, method, query: {id: session.id}, body: {status: 'delivered', trackingUrl: ''}} as unknown as ApiRequest
  }
  try {
    const listing = response()
    await handleOrders(request('GET'), listing.res)
    assert.equal(listing.res.statusCode, 200)
    const orders = listing.result().orders as Order[]
    assert.equal(orders.length, 1)
    assert.deepEqual(orders[0].address, ['Test street', 'TEST', 'GB'])
    assert.equal(orders[0].items[0].quantity, 2)
    assert.equal(JSON.stringify(orders).includes('must-not-leak'), false)
    assert.equal(JSON.stringify(orders).includes('payment_method'), false)
    const blocked = response()
    await handleOrderUpdate(request('POST', 'https://untrusted.example'), blocked.res)
    assert.equal(blocked.res.statusCode, 403)
    const update = response()
    await handleOrderUpdate(request('POST'), update.res)
    assert.equal(update.res.statusCode, 200)
    assert.equal((update.result().order as Order).emails.filter((email) => email.kind === 'feedback').length, 1)
    const duplicate = response()
    await handleOrderUpdate(request('POST'), duplicate.res)
    assert.equal((duplicate.result().order as Order).emails.length, 2)
  } finally {
    globalThis.fetch = originalFetch
    process.chdir(oldCwd)
    // The process-scoped SQLite handle closes when this isolated test process exits.
    // Windows keeps its open database locked until then; retain the OS temp directory.
  }
})
