import { useEffect, useId, useRef, useState } from 'react'
import Icon from './Icon.jsx'

function CountUp({ value }) {
  const [display, setDisplay] = useState(value)
  useEffect(() => {
    const match = String(value).match(/^(\d+(?:\.\d+)?)(.*)$/)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!match || motion.matches) return
    const [, number, suffix] = match
    const precision = number.split('.')[1]?.length ?? 0
    const started = performance.now()
    let frame
    const update = now => {
      const progress = motion.matches ? 1 : Math.min((now - started) / 420, 1)
      setDisplay(progress === 1 ? value : `${(Number(number) * (1 - (1 - progress) ** 3)).toFixed(precision)}${suffix}`)
      if (progress < 1) frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <><span className="sr-only">{value}</span><span aria-hidden="true">{display}</span></>
}

export function Stat({ icon, tone = 'indigo', value, label, animate = false }) {
  return (
    <div className="card stat">
      <div className={`icon i-${tone}`}>{typeof icon === 'string' ? <Icon name={({ indigo: 'target', emerald: 'check', amber: 'flame', violet: 'chart', cyan: 'code' })[tone] || 'chart'} size={22} /> : icon}</div>
      <div>
        <div className="n">{animate ? <CountUp key={value} value={value} /> : value}</div>
        <div className="l">{label}</div>
      </div>
    </div>
  )
}

export function ProgressBar({ pct, tone, thin }) {
  const cls = `progress${thin ? ' progress-thin' : ''}${tone ? ` progress-${tone}` : ''}`
  const percent = Math.min(100, Math.max(0, pct))
  return (
    <div className={cls} role="progressbar" aria-label="Completion" aria-valuenow={Math.round(percent)}>
      <div style={{ width: `${percent}%` }} />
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
  const dialog = useRef(null)
  const headingId = useId()
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog ref={dialog} aria-labelledby={headingId} className="modal"
      style={wide ? { maxWidth: 680 } : undefined}
      onCancel={(event) => { event.preventDefault(); onClose?.() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose?.()
      }}>
      <header className="row-between mb-2">
        <h3 id={headingId}>{title}</h3>
        <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button>
      </header>
      {children}
    </dialog>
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
