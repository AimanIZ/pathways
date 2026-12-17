import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import AuthAside from '../components/AuthAside.jsx'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { login, loginForPresentation } = useAuth()
  const navigate = useNavigate()
  const presentationLogin = useRef(null)
  const presentationSite = import.meta.env.DEV && window.location.port === '5174'

  useEffect(() => {
    if (!presentationLogin.current) {
      const code = new URLSearchParams(window.location.hash.slice(1)).get('presentation')
      if (!code) return
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
      setBusy(true)
      presentationLogin.current = loginForPresentation(code)
    }
    let active = true
    presentationLogin.current.then(() => {
      if (active) navigate('/app', { replace: true })
    }).catch(err => {
      if (active) { setError(err.message); setBusy(false) }
    })
    return () => { active = false }
  }, [loginForPresentation, navigate])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(email, password)
      navigate(user.role === 'admin' ? '/admin' : '/app')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap">
      <AuthAside />
      <div className="card auth-card">
        <Link to="/" className="brand" style={{ marginBottom: 18 }}>
          <span className="brand-mark">◈</span>
          <span>Pathways</span>
        </Link>
        <h1>{presentationSite ? 'Presentation sign-in' : 'Welcome back'}</h1>
        <p className="muted small">{presentationSite ? 'Use the temporary credentials printed by the demo launcher.' : 'Log in to continue your progression.'}</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" autoComplete="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" autoComplete="current-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
          </div>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        <p className="small muted mt-2" style={{ textAlign: 'center' }}>
          New here? <Link to="/register">Create a free account</Link>
        </p>
        {presentationSite ? (
          <p className="small mt-2"><a href="http://localhost:5173/admin">Back to admin dashboard</a></p>
        ) : import.meta.env.DEV && <div className="demo-creds">
          <strong>Demo accounts</strong>
          <br />
          Learner: <code>learner@progression.com</code> / <code>Learner@123</code>
          <br />
          Admin: <code>admin@progression.com</code> / <code>Admin@123</code>
        </div>}
      </div>
    </div>
  )
}
