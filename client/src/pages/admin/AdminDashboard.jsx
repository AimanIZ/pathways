import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { api } from '../../api/client.js'
import { Stat, fmtDate, fmtSeconds } from '../../components/ui.jsx'

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [openingDemo, setOpeningDemo] = useState(false)
  const [demoError, setDemoError] = useState('')

  useEffect(() => {
    api.get('/admin/stats').then(setData).catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="alert alert-error">{error}</div>
  if (!data) return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  const { stats, recentAttempts, signupGrowth } = data
  const openDemo = async () => {
    setOpeningDemo(true)
    setDemoError('')
    try {
      const { code, origin } = await api.post('/auth/demo/start')
      window.location.assign(new URL(`/login#presentation=${encodeURIComponent(code)}`, origin).href)
    } catch (err) {
      setDemoError(err.message)
      setOpeningDemo(false)
    }
  }

  return (
    <div>
      <div className="row-between wrap">
        <h1 style={{ fontSize: 26 }}>Admin overview</h1>
        {(import.meta.env.DEV || import.meta.env.VITE_PATHWAYS_HOSTED_DEMO === '1') && (
          <button type="button" className="btn btn-primary" onClick={openDemo} disabled={openingDemo}>
            {openingDemo ? 'Opening presentation…' : 'Open presentation demo'}
          </button>
        )}
      </div>
      {demoError && <div className="alert alert-error" role="alert">{demoError}</div>}
      <p className="muted">System health at a glance.</p>

      <div className="grid grid-4">
        <Stat icon="👩‍🎓" tone="indigo" value={stats.learners} label="Learner accounts" />
        <Stat icon="📚" tone="violet" value={stats.contentItems} label="Content items" />
        <Stat icon="❓" tone="cyan" value={stats.questions} label="Questions in bank" />
        <Stat icon="🎯" tone="amber" value={`${stats.passRate}%`} label={`Quiz pass rate (${stats.quizAttempts} attempts)`} />
      </div>

      <div className="grid grid-2 mt-3">
        <div className="card card-pad">
          <h3 style={{ fontSize: 16 }}>New signups — last 30 days</h3>
          {signupGrowth.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={signupGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f6" />
                <XAxis dataKey="d" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="n" name="signups" fill="var(--primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="muted small" style={{ padding: 30, textAlign: 'center' }}>No signups in the last 30 days.</p>
          )}
        </div>
        <div className="card card-pad">
          <h3 style={{ fontSize: 16 }}>Recent quiz attempts</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Learner</th>
                  <th>Phase</th>
                  <th>Score</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {recentAttempts.map((a, i) => (
                  <tr key={i}>
                    <td>
                      <strong className="small">{a.name}</strong>
                      <div className="muted small">{a.email}</div>
                    </td>
                    <td className="small">
                      {a.track_name} · {a.phase_name}
                    </td>
                    <td>
                      <span className={`badge ${a.passed ? 'badge-emerald' : 'badge-red'}`}>{a.percentage}%</span>
                    </td>
                    <td className="muted small">{fmtDate(a.created_at)}</td>
                  </tr>
                ))}
                {recentAttempts.length === 0 && (
                  <tr>
                    <td colSpan="4" className="muted" style={{ textAlign: 'center', padding: 24 }}>
                      No quiz attempts yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-4 mt-3">
        <Stat icon="🧭" tone="emerald" value={stats.tracks} label="Active tracks" />
        <Stat icon="🚪" tone="indigo" value={stats.phases} label="Phases" />
        <Stat icon="📝" tone="cyan" value={stats.enrollments} label="Enrollments" />
        <Stat icon="📊" tone="violet" value={stats.quizAttempts} label="Total attempts" />
      </div>
    </div>
  )
}
