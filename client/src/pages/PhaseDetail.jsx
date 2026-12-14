import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import { statusBadge, ProgressBar, TYPE_ICONS, TYPE_LABEL, fmtSeconds } from '../components/ui.jsx'

const BEAT_MS = 30_000 // heartbeat every 30s while studying

export default function PhaseDetail() {
  const { trackId, phaseId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [gate, setGate] = useState(null)
  const [checked, setChecked] = useState({})
  const lastBeatRef = useRef(Date.now())

  const load = useCallback(async () => {
    try {
      const [content, status] = await Promise.all([
        api.get(`/tracks/${trackId}/phases/${phaseId}/content`),
        api.get(`/phases/${phaseId}/gate`)
      ])
      setData(content)
      setChecked(Object.fromEntries(content.items.map(item => [item.id, item.completed])))
      setGate(status.gate)
    } catch (error) { setError(error.message) }
  }, [trackId, phaseId])

  useEffect(() => {
    setData(null)
    setGate(null)
    setError('')
    load()
  }, [load])

  // Study time heartbeat — POST seconds to the backend while the page is open.
  // On unmount (e.g. navigating away inside the app) the remaining seconds are
  // flushed with one final beat. Uses a ref so the interval is created once.
  useEffect(() => {
    if (data?.phase.id !== Number(phaseId)) return
    lastBeatRef.current = Date.now()
    const beat = () => {
      const now = Date.now()
      const secs = Math.round((now - lastBeatRef.current) / 1000)
      if (secs >= 5) {
        api.post('/tracks/progress/heartbeat', { phaseId: Number(phaseId), seconds: secs })
          .then(() => setData(current => current?.phase.id === Number(phaseId) ? { ...current, timeSpentSeconds: current.timeSpentSeconds + secs } : current))
          .catch(error => setError(error.message))
        lastBeatRef.current = now
      }
    }
    const t = setInterval(beat, BEAT_MS)
    return () => {
      clearInterval(t)
      const secs = Math.round((Date.now() - lastBeatRef.current) / 1000)
      if (secs >= 5) api.post('/tracks/progress/heartbeat', { phaseId: Number(phaseId), seconds: secs }).catch(() => {})
    }
  }, [phaseId, data?.phase.id])

  const toggle = async (id) => {
    setError('')
    const next = !checked[id]
    setChecked((c) => ({ ...c, [id]: next }))
    try {
      await api.post(`/tracks/content/${id}/complete`, { completed: next })
    } catch (e) {
      setError(e.message)
    }
    // Refresh material and gate state without starting a quiz.
    load()
  }

  if (error && !data) return <div className="alert alert-error">{error}</div>
  if (!data) return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  const { phase, items, timeSpentSeconds } = data
  const done = items.filter((i) => checked[i.id]).length
  const total = items.length
  const gateReady = gate?.allowed && (gate.reason === 'ready' || gate.reason === 'already_passed')

  const startQuiz = async () => {
    // fetch a fresh randomized quiz, then move to the quiz page
    try {
      const quiz = await api.get(`/phases/${phaseId}/quiz`)
      sessionStorage.setItem(`quiz_${user.id}_${phaseId}`, JSON.stringify(quiz))
      navigate(`/app/track/${trackId}/phase/${phaseId}/quiz`)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="page-narrow">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <Link to={`/app/track/${trackId}`} className="small">
        ← {phase.track_name}
      </Link>
      <div className="row-between wrap mt-1 mb-2">
        <div>
          <h1 style={{ fontSize: 24, margin: 0 }}>
            Phase {phase.phase_order}: {phase.name}
          </h1>
          <p className="muted small" style={{ margin: '6px 0 0' }}>{phase.description}</p>
        </div>
        {statusBadge(phase.status || 'unlocked')}
      </div>

      <div className="card card-pad">
        <div className="row-between small mb-1">
          <span className="muted">
            📚 Content: <strong className="tone-primary">{done}</strong>/{total} completed
          </span>
          <span className="muted">
            ⏱️ Time on phase: <strong>{fmtSeconds(timeSpentSeconds)}</strong>
          </span>
        </div>
        <ProgressBar pct={total ? (done / total) * 100 : 0} />
        <p className="small muted mt-1 mb-0">
          Work through every resource (mark each one done when finished). The quiz unlocks once all {total} are
          complete.
        </p>
      </div>

      <div className="phase-grid mt-2">
        <div>
          {items.map((item) => (
            <div className={`content-item ${checked[item.id] ? 'done' : ''}`} key={item.id} style={{ marginBottom: 10 }}>
              <span className={`type-icon ${item.resource_type}`}>{TYPE_ICONS[item.resource_type]}</span>
              <div style={{ flex: 1 }}>
                <div className="title">{item.title}</div>
                <div className="meta">
                  <span className="badge badge-gray">{TYPE_LABEL[item.resource_type]}</span>
                  <span className="badge badge-violet">{item.source}</span>
                  <span className="muted small">topic: {item.topic}</span>
                </div>
              </div>
              <a href={item.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                Open ↗
              </a>
              <button
                type="button"
                className={`checkbox ${checked[item.id] ? 'on' : ''}`}
                aria-pressed={Boolean(checked[item.id])}
                aria-label={`${checked[item.id] ? 'Mark incomplete' : 'Mark complete'}: ${item.title}`}
                title={checked[item.id] ? 'Mark as not done' : 'Mark as completed'}
                onClick={() => toggle(item.id)}
              >
                ✓
              </button>
            </div>
          ))}
        </div>

        <div>
          <div className="card card-pad" style={{ position: 'sticky', top: 82 }}>
            <h3 style={{ fontSize: 16, marginTop: 0 }}>🚪 Competency gate</h3>
            {!gate && <p className="muted small">Checking gate status…</p>}
            {gate && gate.allowed && gate.reason === 'ready' && (
              <>
                <div className="alert alert-success" style={{ marginBottom: 12 }}>
                  All content completed — the quiz is unlocked!
                </div>
                <p className="small muted">
                  {phase.quiz_size} questions drawn randomly from the phase bank. Pass with{' '}
                  <strong>{phase.pass_score}%</strong> to unlock the next phase.
                </p>
                <button className="btn btn-primary btn-block btn-lg" onClick={startQuiz}>
                  Start the quiz →
                </button>
              </>
            )}
            {gate && gate.allowed && gate.reason === 'already_passed' && (
              <><div className="alert alert-success" style={{ marginBottom: 12 }}>
                ✓ You already passed this gate. You can review the material or retake the quiz to improve your score.
              </div><button className="btn btn-primary btn-block" onClick={startQuiz}>Retake quiz</button></>
            )}
            {gate && !gate.allowed && (
              <>
                <div className="alert alert-info">{gate.message}</div>
                <button className="btn btn-ghost btn-block" disabled>
                  Quiz locked
                </button>
              </>
            )}
            <div className="divider" />
            <div className="small muted">
              💡 Fail the gate? The <strong>WDM engine</strong> will recommend the exact resources that match your
              weak spots — based on the topics you missed, your attempt count, and your study time.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
