import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { api } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import { Stat, ProgressBar, statusBadge, Empty, fmtSeconds, fmtDate } from '../components/ui.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/dashboard').then(setData).catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="alert alert-error">{error}</div>
  if (!data) return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  const { streaks, overall, tracks } = data
  const activeTrack = tracks.find(track => track.phases.some(phase => ['unlocked', 'in_progress'].includes(phase.status)))
  const activePhase = activeTrack?.phases.find(phase => ['unlocked', 'in_progress'].includes(phase.status))

  // Chart 1: quiz scores per attempt (flattened across tracks/phases)
  const quizChart = tracks
    .flatMap((t) =>
      t.phases.flatMap((p) => p.quizScores.map((s, i) => ({ name: `${t.name.split(' ')[0]} · ${p.name}`.slice(0, 14) || p.name, score: s.percentage, passed: s.passed })))
    )
    .slice(-12)

  // Chart 2: study time per phase (hours)
  const timeChart = tracks.flatMap((t) =>
    t.phases.map((p) => ({ name: `${t.name.split(' ')[0]} ${p.order}`, hours: +(p.timeSpentSeconds / 3600).toFixed(1) }))
  )

  return (
    <div>
      <div className="row-between wrap mb-3 dashboard-heading">
        <div>
          <span className="eyebrow">YOUR PERSONAL LEARNING SPACE</span>
          <h1 style={{ fontSize: 26 }}>Your progress</h1>
          <p className="muted small">Competency-gated tracks · progress only when you pass.</p>
        </div>
        <Link to="/app/tracks" className="btn btn-primary">
          + Browse tracks
        </Link>
      </div>

      <section className="dashboard-welcome">
        <div><span className="welcome-kicker"><span className="live-dot" /> ONE STEP AT A TIME</span><h2>Keep your curiosity going,<br /><em>{user?.name?.split(' ')[0] || 'learner'}.</em></h2><p>{activePhase ? `Your next chapter is ${activePhase.name} in ${activeTrack.name}. Pick up where you left off.` : tracks.length ? 'Look at how far you have come. Your next learning adventure is waiting.' : 'Big goals start with a small first step. Choose a track and make today your starting point.'}</p><Link to={activePhase ? `/app/track/${activeTrack.id}/phase/${activePhase.id}` : '/app/tracks'} className="btn btn-lime">{activePhase ? 'Continue learning' : 'Explore learning tracks'}<Icon name="arrow" size={18} /></Link></div>
        <div className="welcome-art" aria-hidden="true"><div className="welcome-orbit" /><span className="welcome-bracket">{'{'}<Icon name="spark" size={48} />{'}'}</span><span className="welcome-art-note">learn → practise → grow</span></div>
      </section>
      <div className="row-between learning-section-label"><h2>Your progress, at a glance</h2><span>Every effort counts.</span></div>
      <div className="grid grid-4">
        <Stat icon="🔥" tone="amber" value={`${streaks.currentStreak} day${streaks.currentStreak === 1 ? '' : 's'}`} label={`Streak · best ${streaks.bestStreak}`} />
        <Stat icon="🚪" tone="indigo" value={overall.phasesPassed} label="Phases passed" />
        <Stat icon="📝" tone="emerald" value={overall.quizzesPassed} label="Quizzes passed" />
        <Stat icon="📈" tone="violet" value={`${overall.avgScore}%`} label="Average quiz score" />
      </div>

      {tracks.length === 0 && (
        <div className="card mt-3">
          <Empty icon="🧭" title="You haven't enrolled in a track yet">
            <Link to="/app/tracks" className="btn btn-primary btn-sm mt-1">Choose your first track →</Link>
          </Empty>
        </div>
      )}

      {tracks.map((t) => (
        <div className="card card-pad mt-3" key={t.id}>
          <div className="row-between wrap">
            <div className="row">
              <span style={{ fontSize: 30 }}>{t.icon}</span>
              <div>
                <h3 style={{ margin: 0 }}>{t.name}</h3>
                <span className="muted small">
                  {t.phasesPassed}/{t.phasesTotal} phases passed · enrolled {fmtDate(t.enrolledAt)}
                </span>
              </div>
            </div>
            <div className="row">
              {t.estimatedCompletion && (
                <span className="badge badge-cyan">📅 Est. completion {t.estimatedCompletion}</span>
              )}
              <Link to={`/app/track/${t.id}`} className="btn btn-ghost btn-sm">
                Open track →
              </Link>
            </div>
          </div>
          <div className="mt-2">
            <ProgressBar pct={t.progressPct} tone={t.progressPct === 100 ? 'emerald' : undefined} />
          </div>
          <div className="grid grid-3 mt-3">
            {t.phases.map((p) => (
              <Link
                key={p.id}
                to={
                  p.status === 'locked'
                    ? '#'
                    : `/app/track/${t.id}/phase/${p.id}`
                }
                onClick={(e) => p.status === 'locked' && e.preventDefault()}
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 14,
                  display: 'block',
                  color: 'inherit',
                  textDecoration: 'none',
                  opacity: p.status === 'locked' ? 0.55 : 1,
                  background: p.status === 'passed' ? 'var(--emerald-soft)' : 'var(--surface-2)'
                }}
              >
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <strong className="small">
                    {p.status === 'locked' ? '🔒 ' : p.status === 'passed' ? '✓ ' : '▶ '}
                    {p.order}. {p.name}
                  </strong>
                  {statusBadge(p.status)}
                </div>
                <ProgressBar thin pct={p.contentTotal ? (p.contentDone / p.contentTotal) * 100 : 0} />
                <div className="small muted mt-1">
                  {p.contentDone}/{p.contentTotal} content · {fmtSeconds(p.timeSpentSeconds)} studied
                  {p.quizScores.length > 0 && ` · best quiz ${Math.max(...p.quizScores.map((s) => s.percentage))}%`}
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}

      <div className="grid grid-2 mt-3">
        <div className="card card-pad">
          <h3 style={{ fontSize: 16 }}>Quiz performance</h3>
          <p className="muted small mb-2">Last {quizChart.length} attempts (target ≥ 70%)</p>
          {quizChart.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={quizChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f6" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} fill="var(--primary)" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty icon="📝" title="No quiz attempts yet" />
          )}
        </div>
        <div className="card card-pad">
          <h3 style={{ fontSize: 16 }}>Study time per phase</h3>
          <p className="muted small mb-2">Tracked automatically while you study</p>
          {timeChart.some((d) => d.hours > 0) ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={timeChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f6" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="hours" radius={[6, 6, 0, 0]} fill="#88a76a" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty icon="⏱️" title="No study time recorded yet" />
          )}
        </div>
      </div>
    </div>
  )
}
