import {useCallback, useEffect, useRef, useState} from 'react'
import {Navigate, useNavigate} from 'react-router-dom'
import type {Clerk} from '@clerk/clerk-js'
import {ApiError, exchangeClerkToken, getAuthConfig, loginWithOverride, type AuthConfig} from '../lib/api'
import {adminClerkAppearance, loadClerk} from '../lib/clerk-login'
import {useAuth} from '../lib/auth'
import {inBetaPortfolio, portfolioHome} from '../lib/public-site'

export function LoginPage() {
  const navigate = useNavigate()
  const {loading, signedIn, refresh} = useAuth()
  const [config, setConfig] = useState<AuthConfig>()
  const [password, setPassword] = useState('')
  const [showOverride, setShowOverride] = useState(false)
  const [error, setError] = useState('')
  const [clerkStatus, setClerkStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const clerkHostRef = useRef<HTMLDivElement | null>(null)
  const exchangingRef = useRef(false)

  useEffect(() => {
    let active = true
    void getAuthConfig()
      .then((value) => {
        if (!active) return
        setConfig(value)
        if (!value.clerkConfigured) setShowOverride(true)
      })
      .catch(() => {
        if (active) setError('Sign-in could not load. Please refresh.')
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!seconds) return
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [seconds > 0])

  const completeClerkSession = useCallback(async (clerk: Clerk) => {
    if (!clerk.session || exchangingRef.current) return
    exchangingRef.current = true
    setBusy(true)
    setError('')
    setClerkStatus('Verifying Google account…')
    try {
      const token = await clerk.session.getToken({skipCache: true})
      if (!token) throw new Error('Could not read Clerk session token. Please try again.')
      await exchangeClerkToken(token)
      window.history.replaceState(null, '', `${import.meta.env.BASE_URL}login`)
      await refresh()
      navigate('/', {replace: true})
    } catch (err) {
      await clerk.signOut().catch(() => undefined)
      setError(err instanceof Error ? err.message : 'Could not sign in with Google.')
      if (err instanceof ApiError && err.retryAfter > 0) setSeconds(err.retryAfter)
      setClerkStatus('')
    } finally {
      exchangingRef.current = false
      setBusy(false)
    }
  }, [navigate, refresh])

  useEffect(() => {
    if (loading || signedIn || !config?.clerkConfigured || !config.publishableKey) return
    const host = clerkHostRef.current
    if (!host) return
    let active = true
    let clerkInstance: Clerk | undefined
    let unsubscribe: (() => void) | undefined

    setClerkStatus('Loading Google sign-in…')
    const loginUrl = new URL(`${import.meta.env.BASE_URL}login`, window.location.origin).href

    void loadClerk(config.publishableKey)
      .then(async (clerk) => {
        if (!active) return
        clerkInstance = clerk
        setClerkStatus('')
        if (window.location.search.includes('__clerk') || window.location.hash.includes('__clerk') || window.location.search.includes('code=')) {
          await clerk.handleRedirectCallback({
            signInFallbackRedirectUrl: loginUrl,
            signUpFallbackRedirectUrl: loginUrl,
          }).catch(() => undefined)
        }
        if (clerk.session) {
          await completeClerkSession(clerk)
          if (!active) return
        }
        clerk.mountSignIn(host, {
          routing: 'hash',
          fallbackRedirectUrl: loginUrl,
          forceRedirectUrl: loginUrl,
          appearance: adminClerkAppearance,
        })
        unsubscribe = clerk.addListener(({session}) => {
          if (active && session) void completeClerkSession(clerk)
        })
      })
      .catch((err) => {
        if (!active) return
        setClerkStatus('')
        setError(err instanceof Error ? err.message : 'Google sign-in could not load.')
        setShowOverride(true)
      })

    return () => {
      active = false
      unsubscribe?.()
      if (clerkInstance && host) {
        try { clerkInstance.unmountSignIn(host) } catch { /* ignore unmount cleanup errors */ }
      }
    }
  }, [loading, signedIn, config, completeClerkSession])

  if (loading) return <div className="login-screen">Loading…</div>
  if (signedIn) return <Navigate to="/" replace />

  async function submitOverride(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || seconds > 0 || !password.trim()) return
    setBusy(true)
    setError('')
    try {
      await loginWithOverride(password)
      setPassword('')
      await refresh()
      navigate('/', {replace: true})
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid override password.')
      if (err instanceof ApiError && err.retryAfter > 0) setSeconds(err.retryAfter)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>{inBetaPortfolio ? 'King Owen Admin' : 'KingOwen Admin'}</h1>
        <p className="login-muted">Sign in with Google through Clerk. Only the verified owner account can enter.</p>
        {error ? <p className="notice error" role="alert">{error}</p> : null}
        {seconds > 0 ? (
          <p className="login-cooldown" role="status">
            Try again in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}.
          </p>
        ) : null}

        {config?.clerkConfigured ? (
          <div className="login-clerk-section">
            {clerkStatus ? <p className="login-muted" role="status">{clerkStatus}</p> : null}
            <div className="login-clerk-host" ref={clerkHostRef} />
          </div>
        ) : config ? (
          <p className="login-muted">
            Google sign-in needs <code>CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code> in{' '}
            <code>admin/.env.local</code>. You can still use the secret override password below.
          </p>
        ) : (
          <p className="login-muted" role="status">Loading sign-in…</p>
        )}

        <div className="login-divider" aria-hidden="true"><span>or</span></div>

        <button
          className="login-override-toggle"
          type="button"
          aria-expanded={showOverride}
          aria-controls="manual-override-form"
          onClick={() => setShowOverride((value) => !value)}
        >
          {showOverride ? 'Hide manual override' : 'Manual override (secret password)'}
        </button>

        {showOverride ? (
          <form id="manual-override-form" className="login-override-form" onSubmit={submitOverride}>
            <label htmlFor="override-password">Secret override password</label>
            <input
              id="override-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter secret password"
              value={password}
              disabled={busy || seconds > 0}
              onChange={(event) => setPassword(event.target.value)}
            />
            {config && !config.overrideEnabled ? (
              <p className="login-muted">
                Set <code>ADMIN_OVERRIDE_PASSWORD</code> in <code>admin/.env.local</code> to enable manual override.
              </p>
            ) : null}
            <button
              className="wp-button"
              type="submit"
              disabled={!config || !config.overrideEnabled || !password.trim() || busy || seconds > 0}
            >
              {busy ? 'Signing in…' : 'Sign in with override'}
            </button>
          </form>
        ) : null}

        {inBetaPortfolio ? <a className="login-portfolio-link" href={portfolioHome}>Back to portfolio</a> : null}
      </div>
    </div>
  )
}
