import { useEffect, useState } from 'react'
import { useLocation, useParams, Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client.js'
import { statusBadge, ProgressBar, fmtSeconds, Empty } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'

export default function TrackDetail() {
  const { trackId } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [enrolling, setEnrolling] = useState(false)
  const navigate = useNavigate()
  const { state } = useLocation()

  const load = () =>
    api
      .get(`/tracks/${trackId}`)
      .then(setData)
      .catch((e) => setError(e.message))

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId])

  const enroll = async () => {
    setEnrolling(true)
    try {
      await api.post(`/tracks/${trackId}/enroll`)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setEnrolling(false)
    }
  }

  if (error && !data) return <div className="alert alert-error">{error}</div>
  if (!data) return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  const { track, phases } = data
  const enrolled = phases[0]?.status !== undefined && phases[0]?.status !== null
  const anyProgress = phases.some((p) => p.status !== 'locked')

  return (
    <div className="page-narrow">
      <Link to="/app/tracks" className="small">
        ← All tracks
      </Link>
      <div className="card card-pad mt-1">
        <div className="row-between wrap">
          <div className="row">
            <span style={{ fontSize: 40 }}>{track.icon}</span>
            <div>
              <h1 style={{ margin: 0, fontSize: 24 }}>{track.name}</h1>
              <p className="muted small" style={{ maxWidth: 520 }}>{track.description}</p>
            </div>
          </div>
          {!anyProgress && (
            <button className="btn btn-primary btn-lg" onClick={enroll} disabled={enrolling}>
              {enrolling ? 'Enrolling…' : 'Enroll in this track'}
            </button>
          )}
        </div>
        {anyProgress && (
          <div className="mt-2">
            <div className="row-between small mb-1">
              <span className="muted">Track progress</span>
              <strong>
                {phases.filter((p) => p.status === 'passed').length}/{phases.length} phases passed
              </strong>
            </div>
            <ProgressBar pct={(phases.filter((p) => p.status === 'passed').length / phases.length) * 100} tone="emerald" />
          </div>
        )}
      </div>

      <div className="mt-3">
        {phases.map((p, idx) => {
          const linkable = p.status !== 'locked'
          return (
            <div className="phase-row" key={p.id}
              data-newly-available={p.status === 'unlocked' && state?.unlockedPhaseId === p.id}>
              <div className="phase-rail">
                <div className={`phase-dot ${p.status}`}>
                  {p.status === 'passed' ? <Icon name="check" size={16} /> : p.status === 'locked' ? <Icon name="lock" size={16} /> : p.phase_order}
                </div>
                {idx < phases.length - 1 && <div className={`phase-line${p.status === 'passed' ? ' done' : ''}`} />}
              </div>
              <div className="card card-pad phase-body" data-status={p.status} style={{ padding: 20 }}>
                <div className="phase-head">
                  <div>
                    <span className="badge badge-gray">Phase {p.phase_order}</span>
                    <h3 style={{ display: 'inline', marginLeft: 10 }}>{p.name}</h3>
                  </div>
                  <div className="row">
                    {statusBadge(p.status)}
                    {linkable && (
                      <Link to={`/app/track/${track.id}/phase/${p.id}`} className="btn btn-primary btn-sm">
                        {p.status === 'passed' ? 'Review' : 'Study this phase →'}
                      </Link>
                    )}
                  </div>
                </div>
                <p className="muted small mt-1">{p.description}</p>
                <div className="grid grid-3 small mt-1">
                  <div>
                    <span className="muted">Pass mark</span>
                    <br />
                    <strong>{p.pass_score}%</strong>
                  </div>
                  <div>
                    <span className="muted">Quiz size</span>
                    <br />
                    <strong>{p.quiz_size} questions</strong>
                  </div>
                  <div>
                    <span className="muted">Time studied</span>
                    <br />
                    <strong>{fmtSeconds(p.timeSpentSeconds)}</strong>
                  </div>
                </div>
                {linkable && (
                  <div className="mt-2">
                    <div className="row-between small mb-1">
                      <span className="muted">
                        Content completed: {p.contentProgress.done}/{p.contentProgress.total}
                      </span>
                      {p.quiz && (
                        <span className="muted">
                          Quiz: {p.quiz.best !== null ? `best ${p.quiz.best}%` : 'not attempted'} · {p.quiz.attempts} attempt
                          {p.quiz.attempts === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                    <ProgressBar thin pct={p.contentProgress.total ? (p.contentProgress.done / p.contentProgress.total) * 100 : 0} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
