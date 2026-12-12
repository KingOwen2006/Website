import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkout, paymentsAllowed} from '../server/shop'
import type {IncomingMessage, ServerResponse} from 'node:http'

test('real payments require an explicitly opted-in local dev server', async () => {
  const keys = ['STRIPE_SECRET_KEY','VERCEL','LOCAL_SHOP_SERVER','ALLOW_LOCAL_LIVE_PAYMENTS','SITE_URL']
  const saved = keys.map(key => [key, process.env[key]] as const)
  try {
    delete process.env.VERCEL
    Object.assign(process.env, {STRIPE_SECRET_KEY: 'rk_live_validation', LOCAL_SHOP_SERVER: 'true', ALLOW_LOCAL_LIVE_PAYMENTS: 'true', SITE_URL: 'http://127.0.0.1:5173'})
    assert.equal(paymentsAllowed(), true)
    process.env.VERCEL = '1'
    assert.equal(paymentsAllowed(), false, 'Vercel must never enable live payments')
    delete process.env.VERCEL
    process.env.SITE_URL = 'https://beta.kingowen.fyi'
    assert.equal(paymentsAllowed(), false, 'remote site URL must be refused')
    process.env.SITE_URL = 'http://127.0.0.1:5173'
    delete process.env.ALLOW_LOCAL_LIVE_PAYMENTS
    assert.equal(paymentsAllowed(), false, 'explicit opt-in is required')
    process.env.ALLOW_LOCAL_LIVE_PAYMENTS = 'true'
    delete process.env.LOCAL_SHOP_SERVER
    assert.equal(paymentsAllowed(), false, 'a dev server is required')
    process.env.LOCAL_SHOP_SERVER = 'true'
    let status = 0
    const response = {writeHead(code: number) {status = code}, end() {}} as unknown as ServerResponse
    await checkout({method: 'POST', socket: {remoteAddress: '203.0.113.1'}} as IncomingMessage, response)
    assert.equal(status, 403, 'non-loopback clients must be refused before reaching Stripe')
    process.env.STRIPE_SECRET_KEY = 'disabled-local-only'
    assert.equal(paymentsAllowed(), false, 'disabled hosted credentials must stay disabled')
  } finally {
    for (const [key, value] of saved) { if (value === undefined) delete process.env[key]; else process.env[key] = value }
  }
})

test('hosted live payments are restricted to the explicitly enabled beta branch and domain', () => {
  const values = {STRIPE_SECRET_KEY: 'rk_live_validation', VERCEL: '1', VERCEL_ENV: 'preview',
    VERCEL_GIT_COMMIT_REF: 'beta', SITE_URL: 'https://beta.kingowen.fyi', ALLOW_BETA_LIVE_PAYMENTS: 'true'}
  const saved = Object.keys(values).map(key => [key, process.env[key]] as const)
  try {
    Object.assign(process.env, values)
    assert.equal(paymentsAllowed(), true)
    for (const [key, value] of [['VERCEL_GIT_COMMIT_REF', 'main'], ['VERCEL_ENV', 'production'],
      ['SITE_URL', 'https://www.kingowen.fyi'], ['ALLOW_BETA_LIVE_PAYMENTS', 'false']]) {
      process.env[key] = value
      assert.equal(paymentsAllowed(), false, key)
      Object.assign(process.env, values)
    }
  } finally {
    for (const [key, value] of saved) {if (value === undefined) delete process.env[key]; else process.env[key] = value}
  }
})
