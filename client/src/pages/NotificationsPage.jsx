import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../api/client.js'
import { Empty, fmtDate } from '../components/ui.jsx'

const TYPE_META = {
  inactivity: { icon: '⏰', label: 'Inactivity reminder', badge: 'badge-amber' },
  milestone: { icon: '🏆', label: 'Milestone', badge: 'badge-emerald' },
  weekly: { icon: '📊', label: 'Weekly summary', badge: 'badge-primary' }
}

export default function NotificationsPage() {
  const { user, updateUser } = useAuth()
  const [settings, setSettings] = useState({
    notify_inactivity: user?.notify_inactivity ?? true,
    notify_milestones: user?.notify_milestones ?? true,
    notify_weekly: user?.notify_weekly ?? true
  })
  const [history, setHistory] = useState(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/notifications').then(({ notifications }) => setHistory(notifications)).catch(() => setHistory([]))
  }, [])

  const save = async (key) => {
    if (saving) return
    setSaving(true)
    setError('')
    const next = { ...settings, [key]: !settings[key] }
    setSettings(next)
    setSaved(false)
    try {
      const response = await api.put('/notifications/settings', { [key]: next[key] })
      const confirmed = Object.fromEntries(Object.entries(response.settings).map(([key, value]) => [key, Boolean(value)]))
      setSettings(confirmed)
      updateUser(confirmed)
      setSaved(true)
      setTimeout(() => setSaved(false), 1500)
    } catch (error) {
      setSettings(settings)
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const TOGGLES = [
    { key: 'notify_inactivity', title: 'Inactivity reminders', desc: 'A nudge when you have been away for 3+ days.' },
    { key: 'notify_milestones', title: 'Milestone celebrations', desc: 'Sent when you pass a phase gate or complete a track.' },
    { key: 'notify_weekly', title: 'Weekly progress summary', desc: 'Every Sunday at 9:00 — your week in numbers.' }
  ]

  return (
    <div className="page-narrow">
      <h1 style={{ fontSize: 26 }}>Email notifications</h1>
      <p className="muted">
        Make room for the updates that help you grow. Choose your reminders, milestones, and progress summaries.
      </p>

      <div className="card card-pad mt-2">
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {TOGGLES.map((t) => (
          <div className="toggle-row" key={t.key}>
            <div>
              <strong className="small">{t.title}</strong>
              <div className="muted small">{t.desc}</div>
            </div>
            <label className="switch">
              <input type="checkbox" aria-label={t.title} checked={settings[t.key]} disabled={saving} onChange={() => save(t.key)} />
              <span className="slider" />
            </label>
          </div>
        ))}
        {saved && <div className="alert alert-success mt-2" style={{ marginBottom: 0 }}>Settings saved ✓</div>}
      </div>

      <h2 className="section-title">Email history</h2>
      <div className="card">
        {history === null && (
          <div className="fullpage-center" style={{ padding: 40 }}><div className="spinner" /></div>
        )}
        {history?.length === 0 && (
          <Empty icon="📭" title="No emails sent yet" >
            Milestone emails appear here the moment you pass a gate.
          </Empty>
        )}
        {history?.map((n, i) => {
          const meta = TYPE_META[n.type] || { icon: '✉️', label: n.type, badge: 'badge-gray' }
          return (
            <div key={i} style={{ padding: '14px 18px', borderBottom: i < history.length - 1 ? '1px solid var(--line)' : 'none' }}>
              <div className="row-between">
                <div className="row">
                  <span style={{ fontSize: 18 }}>{meta.icon}</span>
                  <div>
                    <strong className="small">{n.subject}</strong>
                    <div>
                      <span className={`badge ${meta.badge}`}>{meta.label}</span>
                    </div>
                  </div>
                </div>
                <span className="muted small">{fmtDate(n.sent_at)}</span>
              </div>
              <p className="small muted mt-1 mb-0" style={{ whiteSpace: 'pre-wrap' }}>{n.body}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
