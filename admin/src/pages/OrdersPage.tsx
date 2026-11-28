import {useEffect, useState, type FormEvent} from 'react'
import {orderStatuses, statusLabels, type Order, type OrdersResponse, type OrderStatus} from '../../shared/orders'
import {listOrders, updateOrder, retryOrderEmail} from '../lib/api'

const formatDate = (value: number) => new Date(value).toLocaleString('en-GB', {dateStyle: 'medium', timeStyle: 'short'})
const emailLabel = (kind: string) => kind === 'feedback' ? 'Product feedback' : statusLabels[kind as OrderStatus]

function OrderCard({order, onUpdate}: {order: Order; onUpdate: (order: Order) => void}) {
  const [status, setStatus] = useState(order.status)
  const [trackingUrl, setTrackingUrl] = useState(order.trackingUrl)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => { setStatus(order.status); setTrackingUrl(order.trackingUrl) }, [order.status, order.trackingUrl])
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const result = await updateOrder(order.id, {status, trackingUrl})
      onUpdate(result.order)
      setMessage('Saved. Any new status email is queued.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save order') }
    finally { setBusy(false) }
  }
  async function retry(kind: string) {
    setBusy(true); setMessage('')
    try { await retryOrderEmail(order.id, kind); setMessage('Email queued for another attempt. Refresh in a minute.') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not retry email') }
    finally { setBusy(false) }
  }
  return <article className="order-card">
    <header className="order-heading"><div><h2>Order {order.reference}</h2><p>{formatDate(order.created)} · {new Intl.NumberFormat('en-GB', {style: 'currency', currency: order.currency}).format(order.total / 100)}</p></div><span className={`order-badge status-${order.status}`}>{statusLabels[order.status]}</span></header>
    <div className="order-columns">
      <section aria-label="Delivery address"><h3>Ship to</h3><address><strong>{order.customer}</strong>{order.address.length ? order.address.map((line, index) => <span key={index}>{line}</span>) : <span>No delivery address collected</span>}</address>{order.email ? <a href={`mailto:${order.email}`}>{order.email}</a> : <p>No customer email available</p>}
        {order.address.length > 0 && <button type="button" className="wp-button" onClick={() => { void navigator.clipboard.writeText([order.customer, ...order.address].join('\n')).then(() => setMessage('Delivery address copied.'), () => setMessage('Could not copy. Select the address text to copy it.')) }}>Copy address</button>}
      </section>
      <section aria-label="Products ordered"><h3>Items</h3><ul className="order-items">{order.items.map((item, index) => <li key={index}><span className="order-quantity">{item.quantity}×</span> {item.name}</li>)}</ul></section>
    </div>
    <form onSubmit={(event) => { void save(event) }} className="order-delivery-form">
      <label className="field">Delivery status<select value={status} onChange={(event) => setStatus(event.target.value as OrderStatus)} disabled={busy}>{orderStatuses.map((value, index) => <option key={value} value={value} disabled={index < orderStatuses.indexOf(order.status)}>{statusLabels[value]}</option>)}</select></label>
      <label className="field">Tracking link <span className="order-help">Optional</span><input type="url" placeholder="https://…" value={trackingUrl} onChange={(event) => setTrackingUrl(event.target.value)} disabled={busy} maxLength={1500} /></label>
      <button className="wp-button" disabled={busy || (status === order.status && trackingUrl === order.trackingUrl)}>{busy ? 'Saving…' : 'Save delivery update'}</button>
    </form>
    <p className="order-help">Saving a new status queues an email. Delivered schedules a feedback request two days later. Customers can reply directly to your Gmail.</p>
    <details><summary>Email activity ({order.emails.length})</summary>{order.emails.length === 0 ? <p>Imported order. Historical confirmations are not sent again.</p> : <ul className="order-email-list">{order.emails.map((email) => <li key={email.kind}><span>{emailLabel(email.kind)}</span><span>{email.state === 'sent' ? `Accepted by Gmail · ${formatDate(email.sent!)}` : email.state === 'needs_review' ? 'Send failed or interrupted — check Gmail Sent before retrying' : email.state === 'sending' ? 'Sending…' : `Queued · ${formatDate(email.due)}`}</span>{email.state === 'needs_review' && <button type="button" className="wp-button" disabled={busy} onClick={() => { void retry(email.kind) }}>Retry email</button>}</li>)}</ul>}</details>
    <p role="status">{message}</p>
  </article>
}

export function OrdersPage() {
  const [data, setData] = useState<OrdersResponse | null>(null)
  const [filter, setFilter] = useState('all')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  async function refresh() {
    setLoading(true); setMessage('')
    try { setData(await listOrders()) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load orders') }
    finally { setLoading(false) }
  }
  useEffect(() => {
    let active = true
    void listOrders().then((result) => { if (active) setData(result) }).catch((error: unknown) => { if (active) setMessage(error instanceof Error ? error.message : 'Could not load orders') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const orders = data?.orders.filter((order) => filter === 'all' || order.status === filter) ?? []
  return <main className="admin-shop admin-orders">
    <header className="orders-page-title"><h1>Orders</h1><p>Prints to pack, addresses to ship to, and delivery updates.</p></header>
    <div className="order-toolbar"><label className="field">Status<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All orders</option>{orderStatuses.map((status) => <option value={status} key={status}>{statusLabels[status]}</option>)}</select></label><button type="button" className="wp-button" disabled={loading} onClick={() => { void refresh() }}>{loading ? 'Loading…' : 'Refresh orders'}</button></div>
    {message && <p role="status">{message}</p>}
    <div aria-busy={loading}>{loading && !data ? <p>Loading your orders from Stripe…</p> : orders.map((order) => <OrderCard key={order.id} order={order} onUpdate={(updated) => setData((previous) => previous ? {...previous, orders: previous.orders.map((item) => item.id === updated.id ? updated : item)} : previous)} />)}{!loading && data && orders.length === 0 && <p>No paid orders match this status.</p>}</div>
    {data?.syncedAt && <p className="order-help">Last synced {formatDate(data.syncedAt)}. Only paid KingOwen shop orders appear here.</p>}
  </main>
}
