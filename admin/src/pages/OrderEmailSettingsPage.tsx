import {useEffect, useState, type FormEvent} from 'react'
import {Link} from 'react-router-dom'
import {getOrderMail, updateOrderMail, sendOrderTestEmail} from '../lib/api'
import type {MailSettings} from '../../shared/orders'

export function OrderEmailSettingsPage() {
  const [mail, setMail] = useState<MailSettings | null>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    void getOrderMail().then((result) => { if (active) setMail(result.mail) }).catch(() => { if (active) setMessage('Could not load Gmail connection status.') })
    return () => { active = false }
  }, [])
  async function connect(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const result = await updateOrderMail({password, enabled: true})
      setMail(result.mail); setPassword('')
      setMessage('Gmail connected. Order emails are enabled; queued updates will send within about a minute while the admin server is running.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not connect Gmail') }
    finally { setBusy(false) }
  }
  async function toggle() {
    setBusy(true); setMessage('')
    try { setMail((await updateOrderMail({enabled: !mail?.enabled})).mail) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not update sending') }
    finally { setBusy(false) }
  }
  async function test() {
    setBusy(true); setMessage('')
    try { await sendOrderTestEmail(); setMessage('Test email sent to kingowen2006fyi@gmail.com.') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not send test email') }
    finally { setBusy(false) }
  }
  return <main className="admin-shop admin-orders">
    <header className="orders-page-title"><h1>Link Gmail</h1><p>Send order updates from kingowen2006fyi@gmail.com.</p></header>
    <section className="order-card" aria-label="Gmail connection">
      <p>{mail ? `${mail.connected ? 'Connected' : 'Not connected'} · ${mail.enabled ? 'Sending enabled' : 'Sending paused'}` : 'Checking connection…'}</p>
      <p>In Google, create an app password named KingOwen Shop. Google requires 2-Step Verification. Use the app password here, rather than your normal Gmail password.</p>
      <a href="https://myaccount.google.com/apppasswords?authuser=kingowen2006fyi%40gmail.com" target="_blank" rel="noreferrer">Open Google App Passwords ↗</a>
      <form onSubmit={(event) => { void connect(event) }}>
        <label className="field">Gmail app password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required disabled={busy} placeholder="16-letter app password" /></label>
        <button className="wp-button" disabled={busy || !password.trim()}>{busy ? 'Connecting…' : 'Connect Gmail and enable order emails'}</button>
      </form>
      {mail?.connected && <div><button className="wp-button" type="button" disabled={busy} onClick={() => { void test() }}>Send me a test email</button><button className="wp-button" type="button" disabled={busy} onClick={() => { void toggle() }}>{mail.enabled ? 'Pause sending' : 'Enable sending'}</button></div>}
      <p className="order-help">The app password is encrypted in your local admin. Connecting enables real emails for pending order updates. Keep the admin server running to send them.</p>
      {message && <p role="status">{message}</p>}
    </section>
    <Link to="/orders">← Back to orders</Link>
  </main>
}
