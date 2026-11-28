import {createCipheriv, createDecipheriv, createHash, randomBytes} from 'node:crypto'
import nodemailer from 'nodemailer'
import {statusLabels, type EmailKind, type Order} from '../../shared/orders.js'

export const sender = 'kingowen2006fyi@gmail.com'
function key() {
  if (!process.env.SESSION_SECRET) throw new Error('Missing SESSION_SECRET')
  return createHash('sha256').update(process.env.SESSION_SECRET).digest()
}
export function seal(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  return Buffer.concat([iv, cipher.update(value), cipher.final(), cipher.getAuthTag()]).toString('base64')
}
export function unseal(value: string) {
  const bytes = Buffer.from(value, 'base64')
  const cipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12))
  cipher.setAuthTag(bytes.subarray(-16))
  return Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]).toString('utf8')
}
export function mailTransport(password: string) {
  return nodemailer.createTransport({host: 'smtp.gmail.com', port: 465, secure: true,
    auth: {user: sender, pass: password}, connectionTimeout: 15000, greetingTimeout: 15000,
    socketTimeout: 30000, disableFileAccess: true, disableUrlAccess: true})
}
const escape = (value: string) => value.replace(/[&<>"']/g, (character) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]!))
export function orderMessage(order: Order, kind: EmailKind) {
  const title = kind === 'feedback' ? 'How was your order?' : statusLabels[kind]
  const descriptions: Record<EmailKind, string> = {
    placed: 'Thanks for your order. Your payment has been received and I’ll get your print ready.',
    dispatched: 'Your order has been dispatched and is on its way.',
    out_for_delivery: 'Your order is out for delivery.',
    delivered: 'Your order has been marked as delivered. I hope you enjoy it!',
    feedback: 'You’ve had a couple of days with your print. How is it? Reply to this email with your feedback — I’d love to hear what you think.',
  }
  const items = order.items.map((item) => `${item.quantity} × ${item.name}`).join('\n')
  const tracking = kind !== 'placed' && kind !== 'feedback' && order.trackingUrl ? `\nTrack your delivery: ${order.trackingUrl}\n` : ''
  const text = `KingOwen\n\n${title}\nOrder ${order.reference}\n\n${descriptions[kind]}\n\n${items}\n${tracking}\nQuestions? Reply to this email.\nKingOwen`
  return {
    subject: `KingOwen · ${title} · ${order.reference}`,
    text,
    html: `<div style="background:#080808;color:#fff;padding:32px;font-family:Arial,sans-serif"><div style="max-width:560px;margin:auto;background:#17181c;border-radius:24px;padding:28px"><p style="color:#9dceff">KingOwen · ${escape(order.reference)}</p><h1 style="font-size:26px">${title}</h1><p style="line-height:1.7;color:#d4d6dd">${escape(descriptions[kind])}</p><p style="white-space:pre-line;line-height:1.7">${escape(items)}</p>${tracking ? `<p><a style="color:#9dceff" href="${escape(order.trackingUrl)}">Track your delivery</a></p>` : ''}<p style="color:#d4d6dd">Questions? Reply to this email.</p></div></div>`,
  }
}
