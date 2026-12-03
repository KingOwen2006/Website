import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseShippingAddress} from '../shared/shipping'
import {account} from '../server/account'
import type {IncomingMessage, ServerResponse} from 'node:http'

const sample = {name: ' Test Buyer ', line1: '1 Test Road', line2: '', city: 'Poole', state: '', postal_code: 'BH1 1AA', country: 'gb'}

test('delivery input is normalized, bounded and limited to supported countries', () => {
  const parsed = parseShippingAddress({...sample, customer: 'someone-else', metadata: {secret: true}}, ['GB'])
  assert.equal(parsed?.name, 'Test Buyer')
  assert.equal(parsed?.country, 'GB')
  assert.equal(parsed && 'customer' in parsed, false)
  assert.equal(parseShippingAddress({...sample, country: 'US'}, ['GB']), undefined)
  assert.equal(parseShippingAddress({...sample, line1: ''}, ['GB']), undefined)
  assert.equal(parseShippingAddress({...sample, name: 'x'.repeat(101)}, ['GB']), undefined)
  assert.equal(parseShippingAddress({...sample, line2: '\u0000invalid'}, ['GB']), undefined)
})

test('delivery updates reject cross-origin requests before loading private data', async () => {
  const previous = process.env.SITE_URL
  process.env.SITE_URL = 'http://127.0.0.1:5173'
  let body = ''
  const headers: Record<string, string> = {}
  const response = {writeHead(status: number, values: Record<string, string>) {this.statusCode = status; Object.assign(headers, values)}, statusCode: 0, end(value: string) {body = value}} as unknown as ServerResponse
  try {
    await account({url: '/api/account?action=delivery', method: 'POST', headers: {origin: 'https://untrusted.example'}} as IncomingMessage, response)
    assert.equal(response.statusCode, 403)
    assert.equal(headers['Cache-Control'], 'no-store')
    assert.deepEqual(JSON.parse(body), {error: 'This request could not be verified.'})
  } finally {
    if (previous === undefined) delete process.env.SITE_URL
    else process.env.SITE_URL = previous
  }
})
