import {createHmac, timingSafeEqual} from 'node:crypto'
import {json, parseCookies, type ApiRequest, type ApiResponse} from './http.js'
import {createClerkClient} from '@clerk/backend'
import {MAX_ATTEMPTS, OVERRIDE_SUBJECT, OWNER_EMAIL, isOwner, sessionMatches} from './login-policy.js'
import {clientKey, reserveAttempt, clearAttempts, claimAlert, markAlertSent} from './login-store.js'
import {mailTransport, sender, unseal} from './order-mail.js'
import {DatabaseSync} from 'node:sqlite'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'

const COOKIE = 'ko_admin_session'
const SESSION_AGE = 60 * 60

type SessionMethod = 'clerk' | 'override'
type SessionPayload = {
  sub: string
  version: 2
  auth: SessionMethod
  exp: number
}

function ownerEmail() {
  return (process.env.ADMIN_OWNER_EMAIL?.trim() || OWNER_EMAIL).toLowerCase()
}

function publishableKey() {
  return process.env.CLERK_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() || ''
}

function clerkConfigured() {
  return Boolean(publishableKey() && process.env.CLERK_SECRET_KEY?.trim())
}

function overridePassword() {
  return process.env.ADMIN_OVERRIDE_PASSWORD?.trim() || process.env.ADMIN_PASSWORD?.trim() || ''
}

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
    const result = await transport.sendMail({
      from: `KingOwen <${sender}>`,
      to: ownerEmail(),
      subject: 'KingOwen admin · Sign-in attempts blocked',
      text: `Three unsuccessful admin access attempts were detected. This browser connection is blocked for 15 minutes.\n\nIf this was you, wait for the cooldown, then sign in with Clerk at ${adminOrigin()}/login.\n\nThis message cannot approve access. No delivery or payment information is included.`,
    })
    if (result.accepted?.length) await markAlertSent(key)
  } catch {console.error('Admin security alert pending: Gmail could not send; will retry on a subsequent blocked attempt')}
  finally {transport.close()}
}

export async function handleAuthConfig(_req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store')
  const hasClerk = clerkConfigured()
  json(res, 200, {
    mode: 'clerk',
    clerkConfigured: hasClerk,
    publishableKey: hasClerk ? publishableKey() : undefined,
    overrideEnabled: Boolean(overridePassword()),
  })
}

function secret() {
  const value = process.env.SESSION_SECRET?.trim()
  if (!value) throw new Error('Missing SESSION_SECRET')
  return value
}

function sign(payload: string) {
  return createHmac('sha256', secret()).update(payload).digest('base64url')
}

function encodeSession(method: SessionMethod) {
  const data: SessionPayload = {
    sub: method === 'clerk' ? ownerEmail() : OVERRIDE_SUBJECT,
    version: 2,
    auth: method,
    exp: Date.now() + SESSION_AGE * 1000,
  }
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url')
  return `${payload}.${sign(payload)}`
}

function readSession(token?: string): SessionPayload | null {
  if (!token) return null
  const [payload, signature, extra] = token.split('.')
  if (extra || !payload || !signature) return null
  const expected = sign(payload)
  const left = Buffer.from(signature)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null
  try {
    const data: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof data !== 'object' || data === null) return null
    if (!sessionMatches(data as Record<string, unknown>, ownerEmail())) return null
    const parsed = data as Partial<SessionPayload>
    return {
      sub: String(parsed.sub),
      version: 2,
      auth: parsed.auth === 'override' || parsed.sub === OVERRIDE_SUBJECT ? 'override' : 'clerk',
      exp: Number(parsed.exp),
    }
  } catch {
    return null
  }
}

function cookieOptions(maxAge = SESSION_AGE) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

export function isAuthenticated(req: ApiRequest) {
  const cookies = req.cookies ?? parseCookies(req.headers.cookie)
  return readSession(cookies[COOKIE]) !== null
}

export function requireAuth(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD' && !sameOrigin(req, res)) return false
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
  if (!sameOrigin(req, res)) return

  const authorization = req.headers.authorization
  const hasBearer = Boolean(authorization?.startsWith('Bearer '))
  const body = (req.body ?? {}) as {password?: unknown; override?: unknown}
  const submittedPassword = typeof body.password === 'string' ? body.password : ''

  if (hasBearer && !clerkConfigured()) {
    json(res, 503, {error: 'Clerk sign-in is not configured.'})
    return
  }

  // Vercel overwrites x-vercel-forwarded-for. Ignore user-controlled x-forwarded-for.
  const forwarded = req.headers['x-vercel-forwarded-for']
  const address = process.env.VERCEL
    ? (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : 'unknown')
    : req.socket.remoteAddress || 'local'

  let key: string
  let attempt: Awaited<ReturnType<typeof reserveAttempt>>
  try {
    key = clientKey(address)
    attempt = await reserveAttempt(key)
  } catch {
    json(res, 503, {error: 'Sign-in protection is temporarily unavailable. Please try later.'})
    return
  }

  const reject = async (message: string) => {
    if (attempt.attempts >= MAX_ATTEMPTS) {
      await securityAlert().catch(() => console.error('Admin security alert could not be queued'))
      const retryAfter = Math.max(1, Math.ceil((attempt.expires - Date.now()) / 1000))
      res.setHeader('Retry-After', retryAfter)
      json(res, 429, {error: 'Too many unsuccessful attempts. Please wait before trying again.', retryAfter})
    } else {
      json(res, 401, {error: message})
    }
  }

  if (attempt.attempts > MAX_ATTEMPTS) {
    await reject('Too many unsuccessful attempts. Please wait before trying again.')
    return
  }

  if (hasBearer && authorization) {
    if (authorization.length > 16000) {
      await reject('Access is limited to the verified KingOwen Clerk account.')
      return
    }
    try {
      const client = createClerkClient({
        secretKey: process.env.CLERK_SECRET_KEY!.trim(),
        publishableKey: publishableKey(),
      })
      const state = await client.authenticateRequest(
        new Request(`${adminOrigin()}/api/auth/login`, {headers: {Authorization: authorization}}),
        {authorizedParties: [adminOrigin()], acceptsToken: 'session_token'},
      )
      const identity = state.toAuth()
      if (!identity?.userId || identity.sessionClaims?.azp !== adminOrigin()) {
        await reject('Access is limited to the verified KingOwen Clerk account.')
        return
      }
      const user = await client.users.getUser(identity.userId)
      if (!isOwner(user, process.env.ADMIN_CLERK_USER_ID?.trim(), ownerEmail())) {
        await reject('Access is limited to the verified KingOwen Clerk account.')
        return
      }
    } catch {
      await reject('Access is limited to the verified KingOwen Clerk account.')
      return
    }
    await clearAttempts(key)
    res.setHeader('Set-Cookie', `${COOKIE}=${encodeSession('clerk')}; ${cookieOptions()}`)
    json(res, 200, {ok: true, method: 'clerk'})
    return
  }

  const expectedOverride = overridePassword()
  if (submittedPassword && expectedOverride && safeEqual(submittedPassword, expectedOverride)) {
    await clearAttempts(key)
    res.setHeader('Set-Cookie', `${COOKIE}=${encodeSession('override')}; ${cookieOptions()}`)
    json(res, 200, {ok: true, method: 'override'})
    return
  }

  await reject(expectedOverride ? 'Invalid override password.' : 'Sign in with Clerk or configure a manual override password.')
}

export async function handleLogout(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    json(res, 405, {error: 'Method not allowed'})
    return
  }
  if (!sameOrigin(req, res)) return
  res.setHeader('Set-Cookie', `${COOKIE}=; ${cookieOptions(0)}`)
  json(res, 200, {ok: true})
}

export async function handleMe(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') {
    json(res, 405, {error: 'Method not allowed'})
    return
  }
  const cookies = req.cookies ?? parseCookies(req.headers.cookie)
  const session = readSession(cookies[COOKIE])
  if (!session) {
    json(res, 401, {error: 'Unauthorized'})
    return
  }
  json(res, 200, {ok: true, user: session.sub, method: session.auth})
}
