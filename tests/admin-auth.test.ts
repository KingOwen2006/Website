import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'node:http'
import {createHmac} from 'node:crypto'
import {OWNER_EMAIL, isOwner, sessionMatches, COOLDOWN_MS} from '../admin/api/_lib/login-policy.js'

const owner = {id: 'user_owner', primaryEmailAddressId: 'email_owner',
  emailAddresses: [{id: 'email_owner', emailAddress: OWNER_EMAIL, verification: {status: 'verified'}}],
  externalAccounts: [{provider: 'oauth_google', emailAddress: OWNER_EMAIL}]}
test('only the verified owner with the matching Google identity can enter admin', () => {
  assert.equal(isOwner(owner), true)
  assert.equal(isOwner({...owner, emailAddresses: [{...owner.emailAddresses[0], emailAddress: 'customer@example.com'}]}), false)
  assert.equal(isOwner({...owner, emailAddresses: [{...owner.emailAddresses[0], verification: {status: 'unverified'}}]}), false)
  assert.equal(isOwner({...owner, externalAccounts: []}), false)
  assert.equal(isOwner({...owner, externalAccounts: [{provider: 'oauth_google', emailAddress: 'other@example.com'}]}), false)
  assert.equal(isOwner(owner, 'another_user'), false)
})
test('Google mode rejects old password sessions, expired cookies and other subjects', () => {
  assert.equal(sessionMatches({sub: 'admin', exp: 200}, true, 100), false)
  assert.equal(sessionMatches({sub: OWNER_EMAIL, version: 2, exp: 200}, true, 100), true)
  assert.equal(sessionMatches({sub: OWNER_EMAIL, version: 2, exp: 100}, true, 100), false)
  assert.equal(sessionMatches({sub: 'customer', version: 2, exp: 200}, true, 100), false)
})
test('persistent cooldown, alert deduplication and HTTP access boundaries', async () => {
  const previous = process.cwd()
  const directory = mkdtempSync(join(tmpdir(), 'ko-admin-auth-'))
  const snapshot = {...process.env}
  process.chdir(directory)
  Object.assign(process.env, {NODE_ENV: 'test', ADMIN_AUTH_MODE: 'google', ADMIN_ORIGIN: 'http://127.0.0.1:3333',
    SESSION_SECRET: 'test-only-session-secret', CLERK_PUBLISHABLE_KEY: 'test-key', CLERK_SECRET_KEY: 'test-key'})
  for (const key of ['VERCEL', 'DATABASE_URL', 'ADMIN_DATABASE_URL', 'ADMIN_ALERT_GMAIL_APP_PASSWORD', 'LOCAL_ORDER_ADMIN']) delete process.env[key]
  const store = await import('../admin/api/_lib/login-store.js')
  const {wrap} = await import('../admin/api/_lib/http.js')
  const {handleLogin, handleMe} = await import('../admin/api/_lib/auth.js')
  const server = createServer((req, res) => {void wrap(req.url === '/me' ? handleMe : handleLogin)(req, res as Parameters<typeof handleLogin>[1])})
  try {
    const key = store.clientKey('test-client')
    const results = await Promise.all(Array.from({length: 5}, () => store.reserveAttempt(key, 1000)))
    assert.deepEqual(results.map((value) => value.attempts), [1,2,3,4,4])
    assert.equal(await store.claimAlert(key, 100000), true)
    assert.equal(await store.claimAlert(key, 100001), false)
    await store.markAlertSent(key)
    assert.equal(await store.claimAlert(key, 300000), false)
    assert.equal((await store.reserveAttempt(key, 1000 + COOLDOWN_MS)).attempts, 1)
    await store.clearAttempts(key)
    assert.equal((await store.reserveAttempt(key, 1000)).attempts, 1)
    assert.ok(!key.includes('test-client'))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const url = `http://127.0.0.1:${address.port}`
    const request = (origin = process.env.ADMIN_ORIGIN!) => fetch(url, {method: 'POST', headers: {Origin: origin, 'Content-Type': 'application/json'}, body: JSON.stringify({password: 'old-password'})})
    assert.equal((await request('https://evil.example')).status, 403)
    assert.equal((await request()).status, 401)
    assert.equal((await request()).status, 401)
    const blocked = await request()
    assert.equal(blocked.status, 429)
    assert.ok(Number(blocked.headers.get('retry-after')) > 0)
    assert.equal(blocked.headers.get('set-cookie'), null)
    assert.equal((await request()).status, 429)
    const payload = Buffer.from(JSON.stringify({sub: 'admin', exp: Date.now() + 60000})).toString('base64url')
    const signature = createHmac('sha256', process.env.SESSION_SECRET!).update(payload).digest('base64url')
    assert.equal((await fetch(`${url}/me`, {headers: {Cookie: `ko_admin_session=${payload}.${signature}`}})).status, 401)
    process.env.VERCEL = '1'
    assert.equal((await request()).status, 503, 'hosted login must not fall back to local storage')
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    process.chdir(previous)
    process.env = snapshot
    // Windows keeps the open SQLite file locked until process exit.
    try {rmSync(directory, {recursive: true, force: true})} catch { /* temporary test database */ }
  }
})
