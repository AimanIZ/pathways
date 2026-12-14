import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { api } from '../api/client.js'

export default function TrackSelection() {
  const navigate = useNavigate()
  const [tracks, setTracks] = useState([])
  const [enrolling, setEnrolling] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/tracks').then(({ tracks }) => setTracks(tracks)).catch(() => {})
  }, [])

  const enroll = async (id) => {
    setEnrolling(id)
    try {
      await api.post(`/tracks/${id}/enroll`)
      navigate(`/app/track/${id}`)
    } catch (error) {
      setError(error.message)
    } finally {
      setEnrolling(null)
    }
  }

  return (
    <div>
      <span className="eyebrow">A DIRECTION FOR YOUR CURIOSITY</span>
      <h1 style={{ fontSize: 26 }}>Skill tracks</h1>
      <p className="muted">
        Enroll in one or more tracks. Each has three competency-gated phases: <strong>Foundations → Core Concepts →
        Applied Practice</strong>.
      </p>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="catalog-note"><Icon name="path" /><p><strong>One track. Three meaningful steps.</strong><span>Build the foundations, connect the concepts, then put your skills to work.</span></p></div>
      <div className="grid grid-2 mt-3">
        {tracks.map((t) => (
          <div className="card card-pad track-hero-card" key={t.id}>
            <div className={`catalog-visual ${t.id === 1 ? 'catalog-c' : 'catalog-web'}`} aria-hidden="true"><span>LEARNING PATH / {String(t.id).padStart(2, '0')}</span><strong>{t.id === 1 ? 'C_' : '</>'}</strong><Icon name={t.id === 1 ? 'code' : 'globe'} size={28} /></div>
            <div className="row">
              <span className="icon">{t.icon}</span>
              <div>
                <h3 style={{ margin: 0 }}>{t.name}</h3>
                <span className="badge badge-primary">3 phases · randomized quizzes</span>
              </div>
            </div>
            <p className="desc">{t.description}</p>
            <div className="phases-mini">
              {t.phases.map((p) => (
                <span className="phase-pill" key={p.id}>
                  {p.phase_order}. {p.name}
                </span>
              ))}
            </div>
            <div className="row mt-2">
              <button
                className="btn btn-primary"
                onClick={() => enroll(t.id)}
                disabled={enrolling === t.id}
              >
                {enrolling === t.id ? 'Enrolling…' : 'Enroll / Continue'}
              </button>
              <Link to={`/app/track/${t.id}`} className="btn btn-ghost">
                View details →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
