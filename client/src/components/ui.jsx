import { useEffect } from 'react'
import Icon from './Icon.jsx'

export function Stat({ icon, tone = 'indigo', value, label }) {
  return (
    <div className="card stat">
      <div className={`icon i-${tone}`}>{typeof icon === 'string' ? <Icon name={({ indigo: 'target', emerald: 'check', amber: 'flame', violet: 'chart', cyan: 'code' })[tone] || 'chart'} size={22} /> : icon}</div>
      <div>
        <div className="n">{value}</div>
        <div className="l">{label}</div>
      </div>
    </div>
  )
}

export function ProgressBar({ pct, tone, thin }) {
  const cls = `progress${thin ? ' progress-thin' : ''}${tone ? ` progress-${tone}` : ''}`
  return (
    <div className={cls}>
      <div style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  )
}

export const statusBadge = (status) => {
  const map = {
    locked: ['badge-gray', '🔒 Locked'],
    unlocked: ['badge-primary', 'Unlocked'],
    in_progress: ['badge-amber', 'In progress'],
    passed: ['badge-emerald', '✓ Passed']
  }
  const [cls, label] = map[status] || ['badge-gray', status]
  return <span className={`badge ${cls}`}>{label}</span>
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" style={wide ? { maxWidth: 680 } : undefined}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}

export function Empty({ icon = '📭', title, children }) {
  return (
    <div className="empty">
      <div className="icon">{icon}</div>
      <strong>{title}</strong>
      {children && <p className="small mt-1">{children}</p>}
    </div>
  )
}

export const TYPE_ICONS = { video: <Icon name="code" size={19} />, article: <Icon name="book" size={19} />, practice: <Icon name="target" size={19} /> }
export const TYPE_LABEL = { video: 'Video', article: 'Article', practice: 'Practice' }

export function fmtSeconds(total) {
  if (!total || total < 60) return `${total || 0}s`
  const m = Math.floor(total / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

export function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
