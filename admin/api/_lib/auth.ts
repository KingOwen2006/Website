import {createHmac, timingSafeEqual} from 'node:crypto'
import {json, parseCookies, type ApiRequest, type ApiResponse} from './http.js'
import {createClerkClient} from '@clerk/backend'
import {MAX_ATTEMPTS, OWNER_EMAIL, isOwner, sessionMatches} from './login-policy.js'
import {clientKey, reserveAttempt, clearAttempts, claimAlert, markAlertSent} from './login-store.js'
import {mailTransport, sender, unseal} from './order-mail.js'
import {DatabaseSync} from 'node:sqlite'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'

const COOKIE = 'ko_admin_session'
const MAX_AGE = 60 * 60 * 24 * 7
const googleMode = () => process.env.ADMIN_AUTH_MODE === 'google'
const sessionAge = () => googleMode() ? 60 * 60 : MAX_AGE
function adminOrigin() {
  const value = process.env.ADMIN_ORIGIN
  if (value) return new URL(value).origin
  if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') return 'http://127.0.0.1:3333'
  throw new Error('Missing ADMIN_ORIGIN')
}
function sameOrigin(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.headers.origin === adminOrigin()) return true
  json(res, 403, {error: 'Open the admin directly to sign in.'})
  return false
}
function gmailPassword() {
  if (process.env.ADMIN_ALERT_GMAIL_APP_PASSWORD) return process.env.ADMIN_ALERT_GMAIL_APP_PASSWORD
  // Reuse the existing encrypted local Gmail connection; never expose it to the browser.
  if (!process.env.VERCEL && process.env.LOCAL_ORDER_ADMIN === 'true') {
    const file = process.env.ADMIN_GMAIL_STORE_PATH || resolve(process.cwd(), '.private-orders/orders.sqlite')
    if (existsSync(file)) {
      const db = new DatabaseSync(file, {readOnly: true})
      try {
        const row = db.prepare("SELECT value FROM settings WHERE key='gmailPassword'").get() as {value: string} | undefined
        if (row) return unseal(row.value)
      } finally {db.close()}
    }
  }
  return undefined
}
async function securityAlert() {
  // One alert window for the owner, even if an attacker rotates client addresses.
  const key = clientKey('owner-security-alert')
  await reserveAttempt(key)
  if (!await claimAlert(key)) return
  const password = gmailPassword()
  if (!password) {console.error('Admin security alert pending: Gmail is not configured'); return}
  const transport = mailTransport(password)
  try {
    const result = await transport.sendMail({from: `KingOwen <${sender}>`, to: OWNER_EMAIL,
      subject: 'KingOwen admin · Sign-in attempts blocked',
      text: `Three unsuccessful admin access attempts were detected. This browser connection is blocked for 15 minutes.\n\nIf this was you, wait for the cooldown, then sign in with your Google account at ${adminOrigin()}/login. Google may ask you to approve on your phone using its own verification settings.\n\nThis message cannot approve access. No delivery or payment information is included.`})
    if (result.accepted?.length) await markAlertSent(key)
  } catch {console.error('Admin security alert pending: Gmail could not send; will retry on a subsequent blocked attempt')}
  finally {transport.close()}
}

export async function handleAuthConfig(_req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store')
  json(res, 200, {mode: googleMode() ? 'google' : 'password', publishableKey: googleMode() ? process.env.CLERK_PUBLISHABLE_KEY : undefined})
}

function secret() {
  const value = process.env.SESSION_SECRET?.trim()
  if (!value) throw new Error('Missing SESSION_SECRET')
  return value
}

function password() {
  const value = process.env.ADMIN_PASSWORD?.trim()
  if (!value) throw new Error('Missing ADMIN_PASSWORD')
  return value
}

function sign(payload: string) {
  return createHmac('sha256', secret()).update(payload).digest('base64url')
}

function encodeSession() {
  const payload = Buffer.from(JSON.stringify({sub: googleMode() ? OWNER_EMAIL : 'admin', version: googleMode() ? 2 : undefined, exp: Date.now() + sessionAge() * 1000})).toString('base64url')
  return `${payload}.${sign(payload)}`
}

function verifySession(token?: string) {
  if (!token) return false
  const [payload, signature, extra] = token.split('.')
  if (extra) return false
  if (!payload || !signature) return false
  const expected = sign(payload)
  const left = Buffer.from(signature)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return false
  try {
    const data: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return typeof data === 'object' && data !== null && sessionMatches(data, googleMode())
  } catch {
    return false
  }
}

function cookieOptions() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${sessionAge()}${secure}`
}

export function isAuthenticated(req: ApiRequest) {
  const cookies = req.cookies ?? parseCookies(req.headers.cookie)
  return verifySession(cookies[COOKIE])
}

export function requireAuth(req: ApiRequest, res: ApiResponse) {
  if (googleMode() && req.method !== 'GET' && req.method !== 'HEAD' && !sameOrigin(req, res)) return false
  if (isAuthenticated(req)) return true
  json(res, 401, {error: 'Unauthorized'})
  return false
}

export function safeEqual(left: string, right: string) {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function handleLogin(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    json(res, 405, {error: 'Method not allowed'})
    return
  }

  if (googleMode()) {await handleGoogleLogin(req, res); return}
  const body = (req.body ?? {}) as {password?: string}
  const submitted = String(body.password ?? '')
  if (!submitted || !safeEqual(submitted, password())) {
    json(res, 401, {error: 'Invalid password'})
    return
  }

  res.setHeader('Set-Cookie', `${COOKIE}=${encodeSession()}; ${cookieOptions()}`)
  json(res, 200, {ok: true})
}

async function handleGoogleLogin(req: ApiRequest, res: ApiResponse) {
  if (!sameOrigin(req, res)) return
  if (!process.env.CLERK_SECRET_KEY || !process.env.CLERK_PUBLISHABLE_KEY) {
    json(res, 503, {error: 'Google sign-in is being configured.'}); return
  }
  // Vercel overwrites x-vercel-forwarded-for. Ignore user-controlled x-forwarded-for.
  const forwarded = req.headers['x-vercel-forwarded-for']
  const address = process.env.VERCEL ? (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : 'unknown') : req.socket.remoteAddress || 'local'
  const key = clientKey(address)
  let attempt: Awaited<ReturnType<typeof reserveAttempt>>
  try {attempt = await reserveAttempt(key)}
  catch {json(res, 503, {error: 'Sign-in protection is temporarily unavailable. Please try later.'}); return}
  const reject = async () => {
    if (attempt.attempts >= MAX_ATTEMPTS) {
      await securityAlert().catch(() => console.error('Admin security alert could not be queued'))
      const retryAfter = Math.max(1, Math.ceil((attempt.expires - Date.now()) / 1000))
      res.setHeader('Retry-After', retryAfter)
      json(res, 429, {error: 'Too many unsuccessful attempts. Please wait before trying again.', retryAfter})
    } else json(res, 401, {error: 'Access is limited to the verified KingOwen Google account.'})
  }
  if (attempt.attempts > MAX_ATTEMPTS) {await reject(); return}
  try {
    const authorization = req.headers.authorization
    if (!authorization?.startsWith('Bearer ') || authorization.length > 16000) {await reject(); return}
    const client = createClerkClient({secretKey: process.env.CLERK_SECRET_KEY, publishableKey: process.env.CLERK_PUBLISHABLE_KEY})
    const state = await client.authenticateRequest(new Request(`${adminOrigin()}/api/auth/login`, {headers: {Authorization: authorization}}), {authorizedParties: [adminOrigin()], acceptsToken: 'session_token'})
    const identity = state.toAuth()
    if (!identity?.userId || identity.sessionClaims?.azp !== adminOrigin()) {await reject(); return}
    const user = await client.users.getUser(identity.userId)
    if (!isOwner(user, process.env.ADMIN_CLERK_USER_ID)) {await reject(); return}
  } catch {await reject(); return}
  await clearAttempts(key)
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeSession()}; ${cookieOptions()}`)
  json(res, 200, {ok: true})
}

export async function handleLogout(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    json(res, 405, {error: 'Method not allowed'})
    return
  }
  if (googleMode() && !sameOrigin(req, res)) return
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
  json(res, 200, {ok: true})
}

export async function handleMe(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') {
    json(res, 405, {error: 'Method not allowed'})
    return
  }
  if (!isAuthenticated(req)) {
    json(res, 401, {error: 'Unauthorized'})
    return
  }
  json(res, 200, {ok: true, user: 'admin'})
}
