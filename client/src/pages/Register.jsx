import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import AuthAside from '../components/AuthAside.jsx'
import { api } from '../api/client.js'

export default function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [checkingSite, setCheckingSite] = useState(true)
  const [registrationUrl, setRegistrationUrl] = useState('')
  const { register } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    api.get('/health').then(site => {
      if (active) setRegistrationUrl(site.registrationUrl || '')
    }).catch(() => {
      // Registration can still report its own availability if this check fails.
    }).finally(() => {
      if (active) setCheckingSite(false)
    })
    return () => { active = false }
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) return setError('Passwords do not match')
    if (password.length < 6) return setError('Password must be at least 6 characters')
    setBusy(true)
    try {
      await register(name, email, password)
      navigate('/app')
    } catch (err) {
      if (err.data?.registrationUrl) setRegistrationUrl(err.data.registrationUrl)
      else setError(err.message)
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
        <h1>{registrationUrl ? 'Presentation demo' : 'Create your account'}</h1>
        {checkingSite ? (
          <p className="muted small" role="status">Checking registration availability…</p>
        ) : registrationUrl ? (
          <>
            <p className="muted small">Create your learner account on the main Pathways site. To open the presentation, use the demo button from the admin dashboard.</p>
            <a className="btn btn-primary btn-block btn-lg" href={registrationUrl}>Create an account on Pathways</a>
          </>
        ) : (
          <>
            <p className="muted small">Free forever. Pick a track and start proving your skills.</p>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <form onSubmit={submit}>
              <div className="field">
                <label htmlFor="full-name">Full name</label>
                <input id="full-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada Lovelace" required />
              </div>
              <div className="field">
                <label htmlFor="email">Email</label>
                <input id="email" autoComplete="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input id="password" autoComplete="new-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" required />
              </div>
              <div className="field">
                <label htmlFor="confirm-password">Confirm password</label>
                <input id="confirm-password" autoComplete="new-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat password" required />
              </div>
              <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
                {busy ? 'Creating account…' : 'Create account'}
              </button>
            </form>
            <p className="small muted mt-2" style={{ textAlign: 'center' }}>
              Already have an account? <Link to="/login">Log in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
