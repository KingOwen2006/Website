import {useEffect, useRef, useState} from 'react'
import {Navigate, useNavigate} from 'react-router-dom'
import {ApiError, exchangeGoogleToken, getAuthConfig, login} from '../lib/api'
import {googleLogin} from '../lib/google-login'
import {useAuth} from '../lib/auth'
import {inBetaPortfolio, portfolioHome} from '../lib/public-site'

export function LoginPage() {
  const navigate = useNavigate()
  const {loading, signedIn, refresh} = useAuth()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [config, setConfig] = useState<Awaited<ReturnType<typeof getAuthConfig>>>()
  const [busy, setBusy] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const completing = useRef(false)
  useEffect(() => {
    let active = true
    void getAuthConfig().then((value) => {if (active) setConfig(value)}).catch(() => {if (active) setError('Sign-in could not load. Please refresh.')})
    return () => {active = false}
  }, [])
  useEffect(() => {
    if (!seconds) return
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [seconds > 0])
  async function signInGoogle(callback = false) {
    if (!config?.publishableKey) {setError('Google sign-in is being configured.'); return}
    setBusy(true)
    setError('')
    try {
      const token = await googleLogin(config.publishableKey, callback)
      if (!token) return
      await exchangeGoogleToken(token)
      window.history.replaceState(null, '', `${import.meta.env.BASE_URL}login`)
      await refresh()
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in')
      if (err instanceof ApiError) setSeconds(err.retryAfter)
    } finally {setBusy(false)}
  }
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    if (config?.mode !== 'google' || completing.current || (!query.has('googleCallback') && !query.has('googleComplete'))) return
    completing.current = true
    void signInGoogle(query.has('googleCallback'))
  }, [config])

  if (loading) return <div className="login-screen">Loading…</div>
  if (signedIn) return <Navigate to="/" replace />

  return (
    <div className="login-screen">
      <form
        className="login-card"
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy || seconds) return
          if (config?.mode === 'google') {await signInGoogle(); return}
          setBusy(true)
          setError('')
          try {
            await login(password)
            await refresh()
            navigate('/')
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not sign in')
          } finally {setBusy(false)}
        }}
      >
        <h1>{inBetaPortfolio ? 'King Owen Admin' : 'KingOwen Admin'}</h1>
        {error ? <p className="notice error" role="alert">{error}</p> : null}
        {config?.mode === 'password' ? <>
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        </> : <p>Sign in with your KingOwen Google account.</p>}
        {seconds > 0 ? <p role="status">Try again in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}.</p> : null}
        <button className="wp-button" type="submit" disabled={!config || busy || seconds > 0}>
          {busy ? 'Signing in…' : config?.mode === 'google' ? 'Continue with Google' : 'Log in'}
        </button>
        {inBetaPortfolio ? <a className="login-portfolio-link" href={portfolioHome}>Back to portfolio</a> : null}
      </form>
    </div>
  )
}
