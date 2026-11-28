import {resolve} from 'node:path'
import {requireAuth} from './auth.js'
import {json, queryValue, type ApiRequest, type ApiResponse} from './http.js'
import {openOrderStore} from './order-store.js'
import {mailTransport, orderMessage, seal, sender, unseal} from './order-mail.js'
import {orderStatuses, type Order, type OrderStatus} from '../../shared/orders.js'

type Address = {line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string}
type Shipping = {name?: string; address?: Address}
type Session = {
  id: string; created: number; amount_total: number; currency: string; payment_status: string;
  metadata: Record<string, string>; customer_details?: {name?: string; email?: string};
  collected_information?: {shipping_details?: Shipping}; shipping_details?: Shipping;
}
let store: ReturnType<typeof openOrderStore> | undefined
function storage() {
  if (process.env.LOCAL_ORDER_ADMIN !== 'true' || process.env.VERCEL) throw new Error('Orders are available only in the local admin')
  return store ??= openOrderStore(resolve(process.cwd(), '.private-orders'))
}
async function stripe<T>(path: string): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key || !/^(rk|sk)_(live|test)_/.test(key)) throw new Error('Local Stripe connection is missing')
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {headers: {
    Authorization: `Bearer ${key}`, 'Stripe-Version': '2026-10-28.endive',
  }, signal: AbortSignal.timeout(20000)})
  if (!response.ok) throw new Error(`Stripe could not retrieve orders (${response.status}). Check the restricted key’s Checkout Sessions read permission.`)
  return await response.json() as T
}
function owned(session: Session) { return session.metadata?.integration === 'kingowen-shop' && session.payment_status === 'paid' }
async function sessionFor(id: string) {
  if (!/^cs_(test|live)_[a-zA-Z0-9]+$/.test(id)) throw new Error('Invalid order ID')
  const session = await stripe<Session>(`checkout/sessions/${encodeURIComponent(id)}`)
  if (!owned(session)) throw new Error('This is not a paid KingOwen shop order')
  return session
}
async function view(session: Session): Promise<Order> {
  const db = storage()
  const state = db.order(session.id)
  const shipping = session.collected_information?.shipping_details ?? session.shipping_details
  const address = shipping?.address
  const items: Order['items'] = []
  let after = ''
  do {
    const page = await stripe<{data: {id: string; description: string; quantity: number}[]; has_more: boolean}>(`checkout/sessions/${session.id}/line_items?limit=100${after ? `&starting_after=${encodeURIComponent(after)}` : ''}`)
    items.push(...page.data.map((item) => ({name: item.description, quantity: item.quantity})))
    after = page.has_more ? page.data[page.data.length - 1]?.id ?? '' : ''
  } while (after)
  return {
    id: session.id, reference: session.id.slice(-10).toUpperCase(), created: session.created * 1000,
    total: session.amount_total, currency: session.currency,
    customer: shipping?.name ?? session.customer_details?.name ?? 'Customer', email: session.customer_details?.email ?? '',
    address: address ? [address.line1, address.line2, address.city, address.state, address.postal_code, address.country].filter((part): part is string => Boolean(part)) : [],
    items, status: state?.status ?? 'placed', trackingUrl: state?.tracking ?? '', deliveredAt: state?.delivered ?? null,
    emails: db.jobs(session.id).map((job) => ({kind: job.kind, state: job.state, due: job.due, sent: job.sent})),
  }
}
let syncPromise: Promise<Session[]> | undefined
async function sync() {
  if (syncPromise) return syncPromise
  syncPromise = (async () => {
    const db = storage()
    const sessions: Session[] = []
    let after = ''
    // Record a baseline: importing historical orders must not send old customers new confirmation emails.
    const baseline = Number(db.get('baseline') ?? Date.now())
    if (!db.get('baseline')) db.set('baseline', String(baseline))
    do {
      const page = await stripe<{data: Session[]; has_more: boolean}>(`checkout/sessions?limit=100${after ? `&starting_after=${encodeURIComponent(after)}` : ''}`)
      for (const session of page.data) {
        if (!owned(session)) continue
        db.register(session.id, session.created * 1000 >= baseline, Date.now())
        sessions.push(session)
      }
      after = page.has_more ? page.data[page.data.length - 1]?.id ?? '' : ''
    } while (after)
    db.set('syncedAt', String(Date.now()))
    return sessions
  })()
  try { return await syncPromise } finally { syncPromise = undefined }
}
function mailSettings() {
  const db = storage()
  return {user: sender, connected: Boolean(db.get('gmailPassword')), enabled: db.get('mailEnabled') === 'true'}
}
let working = false
export async function runOrderWorker() {
  if (working) return
  working = true
  try {
    await sync()
    const db = storage()
    if (!mailSettings().enabled || !mailSettings().connected) return
    const transport = mailTransport(unseal(db.get('gmailPassword')!))
    try {
      for (const job of db.due(Date.now())) {
        db.mark(job.id, 'sending')
        try {
          const order = await view(await sessionFor(job.order_id))
          if (!order.email) throw new Error('Order has no email')
          const result = await transport.sendMail({from: `KingOwen <${sender}>`, replyTo: sender, to: order.email,
            messageId: `<kingowen-${job.order_id}-${job.kind}@gmail.com>`, ...orderMessage(order, job.kind)})
          if (!result.accepted?.length) throw new Error('Email not accepted')
          db.mark(job.id, 'sent', Date.now())
        } catch {
          // Never expose SMTP errors containing credentials or customer details.
          // A failed/ambiguous send is reviewed in admin before retrying.
          db.mark(job.id, 'needs_review')
        }
      }
    } finally { transport.close() }
  } finally { working = false }
}
function protect(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (!requireAuth(req, res)) return false
  const remote = req.socket.remoteAddress
  const host = req.headers.host ?? ''
  if (process.env.LOCAL_ORDER_ADMIN !== 'true' || process.env.VERCEL || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote ?? '') || !/^(127\.0\.0\.1|localhost|\[::1\]):3333$/.test(host)) {
    json(res, 403, {error: 'Orders are available only in the local admin'}); return false
  }
  if (req.method !== 'GET' && req.headers.origin !== `http://${host}`) {
    json(res, 403, {error: 'Invalid request origin'}); return false
  }
  return true
}
export async function handleOrders(req: ApiRequest, res: ApiResponse) {
  if (!protect(req, res)) return
  const sessions = await sync()
  const orders: Order[] = []
  // Bound concurrent Stripe calls while keeping every paid order visible.
  for (let i = 0; i < sessions.length; i += 8) orders.push(...await Promise.all(sessions.slice(i, i + 8).map(view)))
  json(res, 200, {orders, mail: mailSettings(), syncedAt: Number(storage().get('syncedAt')) || null})
}
export async function handleOrderUpdate(req: ApiRequest, res: ApiResponse) {
  if (!protect(req, res)) return
  const id = queryValue(req.query, 'id') ?? ''
  const body = req.body as {status?: unknown; trackingUrl?: unknown}
  if (!orderStatuses.includes(body.status as OrderStatus) || typeof body.trackingUrl !== 'string' || body.trackingUrl.length > 1500) {
    json(res, 400, {error: 'Invalid delivery status or tracking link'}); return
  }
  const tracking = body.trackingUrl.trim()
  if (tracking) {
    try { if (new URL(tracking).protocol !== 'https:') throw new Error() }
    catch { json(res, 400, {error: 'Tracking links must start with https://'}); return }
  }
  const session = await sessionFor(id)
  storage().register(id, false, Date.now())
  try { storage().advance(id, body.status as OrderStatus, tracking, Date.now()) }
  catch (error) { json(res, 409, {error: error instanceof Error ? error.message : 'Could not update status'}); return }
  json(res, 200, {order: await view(session)})
}
export async function handleMailSettings(req: ApiRequest, res: ApiResponse) {
  if (!protect(req, res)) return
  if (req.method === 'GET') { json(res, 200, {mail: mailSettings()}); return }
  const body = req.body as {password?: unknown; enabled?: unknown}
  const db = storage()
  if (typeof body.password === 'string' && body.password.trim()) {
    const password = body.password.replace(/\s/g, '')
    if (!/^[a-zA-Z]{16}$/.test(password)) { json(res, 400, {error: 'Enter the 16-letter Gmail app password'}); return }
    const transport = mailTransport(password)
    try { await transport.verify() }
    catch { json(res, 400, {error: 'Gmail could not connect. Check the app password and 2-Step Verification.'}); return }
    finally { transport.close() }
    db.set('gmailPassword', seal(password))
  }
  if (typeof body.enabled === 'boolean') {
    if (body.enabled && !db.get('gmailPassword')) { json(res, 400, {error: 'Connect Gmail first'}); return }
    db.set('mailEnabled', String(body.enabled))
  }
  json(res, 200, {mail: mailSettings()})
}
export async function handleEmailRetry(req: ApiRequest, res: ApiResponse) {
  if (!protect(req, res)) return
  const id = queryValue(req.query, 'id') ?? ''
  const body = req.body as {kind?: unknown}
  await sessionFor(id)
  const job = storage().jobs(id).find((item) => item.kind === body.kind && item.state === 'needs_review')
  if (!job) { json(res, 400, {error: 'No failed email to retry'}); return }
  storage().mark(job.id, 'pending')
  json(res, 200, {ok: true})
}
export async function handleMailTest(req: ApiRequest, res: ApiResponse) {
  if (!protect(req, res)) return
  const password = storage().get('gmailPassword')
  if (!password) { json(res, 400, {error: 'Connect Gmail first'}); return }
  const transport = mailTransport(unseal(password))
  try {
    await transport.sendMail({from: `KingOwen <${sender}>`, to: sender, replyTo: sender,
      subject: 'KingOwen · Order email connection test',
      text: 'Your KingOwen shop email connection is working. Order updates and product feedback requests will be sent from this Gmail address when order emails are enabled in your local admin. This is a test; no order status has changed.'})
    json(res, 200, {ok: true})
  } catch { json(res, 502, {error: 'Gmail could not send the test message. Check your app password and Gmail sending limits.'}) }
  finally { transport.close() }
}
