import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'node:http'
import {createHmac} from 'node:crypto'
import {OWNER_EMAIL, OVERRIDE_SUBJECT, isOwner, sessionMatches, COOLDOWN_MS} from '../admin/api/_lib/login-policy.js'

const owner = {
  id: 'user_owner',
  primaryEmailAddressId: 'email_owner',
  emailAddresses: [{id: 'email_owner', emailAddress: OWNER_EMAIL, verification: {status: 'verified'}}],
  externalAccounts: [{provider: 'oauth_google', emailAddress: OWNER_EMAIL}],
}

test('only the verified owner Clerk account can enter admin', () => {
  assert.equal(isOwner(owner), true)
  assert.equal(isOwner({...owner, externalAccounts: []}), true)
  assert.equal(isOwner({...owner, emailAddresses: [{...owner.emailAddresses[0], emailAddress: 'customer@example.com'}]}), false)
  assert.equal(isOwner({...owner, emailAddresses: [{...owner.emailAddresses[0], verification: {status: 'unverified'}}]}), false)
  assert.equal(isOwner(owner, 'another_user'), false)
  assert.equal(isOwner(owner, 'user_owner'), true)
})

test('version-2 Clerk and manual override sessions are accepted while legacy and expired cookies are rejected', () => {
  assert.equal(sessionMatches({sub: 'admin', exp: 200}, OWNER_EMAIL, 100), false)
  assert.equal(sessionMatches({sub: OWNER_EMAIL, version: 2, exp: 200}, OWNER_EMAIL, 100), true)
  assert.equal(sessionMatches({sub: OVERRIDE_SUBJECT, version: 2, exp: 200}, OWNER_EMAIL, 100), true)
  assert.equal(sessionMatches({sub: OWNER_EMAIL, version: 2, exp: 100}, OWNER_EMAIL, 100), false)
  assert.equal(sessionMatches({sub: OVERRIDE_SUBJECT, version: 2, exp: 100}, OWNER_EMAIL, 100), false)
  assert.equal(sessionMatches({sub: 'customer', version: 2, exp: 200}, OWNER_EMAIL, 100), false)
})

test('Clerk config, manual secret password override, persistent cooldown and HTTP access boundaries', async () => {
  const previous = process.cwd()
  const directory = mkdtempSync(join(tmpdir(), 'ko-admin-auth-'))
  const snapshot = {...process.env}
  process.chdir(directory)
  Object.assign(process.env, {
    NODE_ENV: 'test',
    ADMIN_ORIGIN: 'http://127.0.0.1:3333',
    SESSION_SECRET: 'test-only-session-secret',
    CLERK_PUBLISHABLE_KEY: 'pk_test_Y2xlcmsuZXhhbXBsZS5jb20k',
    CLERK_SECRET_KEY: 'sk_test_example',
    ADMIN_OVERRIDE_PASSWORD: 'super-secret-override-pass',
  })
  for (const key of ['VERCEL', 'DATABASE_URL', 'ADMIN_DATABASE_URL', 'ADMIN_ALERT_GMAIL_APP_PASSWORD', 'LOCAL_ORDER_ADMIN', 'ADMIN_PASSWORD']) {
    delete process.env[key]
  }
  const store = await import('../admin/api/_lib/login-store.js')
  const {wrap} = await import('../admin/api/_lib/http.js')
  const {handleAuthConfig, handleLogin, handleMe} = await import('../admin/api/_lib/auth.js')
  const server = createServer((req, res) => {
    const handler = req.url === '/me' ? handleMe : req.url === '/config' ? handleAuthConfig : handleLogin
    void wrap(handler)(req, res as Parameters<typeof handleLogin>[1])
  })
  try {
    const key = store.clientKey('test-client')
    const results = await Promise.all(Array.from({length: 5}, () => store.reserveAttempt(key, 1000)))
    assert.deepEqual(results.map((value) => value.attempts), [1, 2, 3, 4, 4])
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

    const cfgRes = await fetch(`${url}/config`)
    assert.equal(cfgRes.status, 200)
    const cfg = (await cfgRes.json()) as {mode: string; clerkConfigured: boolean; publishableKey?: string; overrideEnabled: boolean}
    assert.equal(cfg.mode, 'clerk')
    assert.equal(cfg.clerkConfigured, true)
    assert.equal(cfg.overrideEnabled, true)
    assert.equal(cfg.publishableKey, process.env.CLERK_PUBLISHABLE_KEY)

    const post = (body: unknown, origin = process.env.ADMIN_ORIGIN!) =>
      fetch(url, {
        method: 'POST',
        headers: {Origin: origin, 'Content-Type': 'application/json'},
        body: JSON.stringify(body),
      })

    // Cross-origin blocked
    assert.equal((await post({password: 'super-secret-override-pass'}, 'https://evil.example')).status, 403)

    // Wrong password rejected, then valid secret override succeeds and clears attempts
    assert.equal((await post({override: true, password: 'wrong-password'})).status, 401)
    const overrideOk = await post({override: true, password: 'super-secret-override-pass'})
    assert.equal(overrideOk.status, 200)
    const cookieHeader = overrideOk.headers.get('set-cookie')
    assert.ok(cookieHeader?.includes('ko_admin_session='))
    assert.ok(cookieHeader?.includes('HttpOnly'))
    const cookiePair = cookieHeader!.split(';')[0]
    const meRes = await fetch(`${url}/me`, {headers: {Cookie: cookiePair}})
    assert.equal(meRes.status, 200)
    const meBody = (await meRes.json()) as {ok: boolean; user: string; method: string}
    assert.equal(meBody.ok, true)
    assert.equal(meBody.user, OVERRIDE_SUBJECT)
    assert.equal(meBody.method, 'override')

    // Legacy v1 cookie is rejected
    const legacyPayload = Buffer.from(JSON.stringify({sub: 'admin', exp: Date.now() + 60000})).toString('base64url')
    const legacySig = createHmac('sha256', process.env.SESSION_SECRET!).update(legacyPayload).digest('base64url')
    assert.equal((await fetch(`${url}/me`, {headers: {Cookie: `ko_admin_session=${legacyPayload}.${legacySig}`}})).status, 401)

    // 3 consecutive failed attempts trigger 429 cooldown even for override password
    assert.equal((await post({override: true, password: 'bad-1'})).status, 401)
    assert.equal((await post({override: true, password: 'bad-2'})).status, 401)
    const blocked = await post({override: true, password: 'bad-3'})
    assert.equal(blocked.status, 429)
    assert.ok(Number(blocked.headers.get('retry-after')) > 0)
    assert.equal(blocked.headers.get('set-cookie'), null)
    // Even the right password is blocked during active cooldown
    assert.equal((await post({override: true, password: 'super-secret-override-pass'})).status, 429)

    // Hosted Vercel environment refuses local SQLite fallback
    process.env.VERCEL = '1'
    assert.equal((await post({override: true, password: 'super-secret-override-pass'})).status, 503)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    process.chdir(previous)
    process.env = snapshot
    try {rmSync(directory, {recursive: true, force: true})} catch { /* temporary test database */ }
  }
})
