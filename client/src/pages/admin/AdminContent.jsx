import { useEffect, useState } from 'react'
import { api } from '../../api/client.js'
import { Modal, TYPE_ICONS, TYPE_LABEL, Empty } from '../../components/ui.jsx'

const BLANK = {
  phase_id: '',
  title: '',
  source: 'MDN Web Docs',
  url: '',
  resource_type: 'article',
  topic: '',
  depth: 2,
  sort_order: 0
}

export default function AdminContent() {
  const [rows, setRows] = useState(null)
  const [phases, setPhases] = useState([])
  const [editing, setEditing] = useState(null) // null | 'new' | row
  const [form, setForm] = useState(BLANK)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api.get('/admin/content').then(({ content }) => setRows(content)).catch((e) => setError(e.message))
  useEffect(() => {
    load()
    api.get('/admin/phases-list').then(({ phases }) => setPhases(phases)).catch(() => {})
  }, [])

  const openNew = () => {
    setError('')
    setForm({ ...BLANK, phase_id: phases[0]?.id || '' })
    setEditing('new')
  }
  const openEdit = (row) => {
    setError('')
    setForm({ ...row })
    setEditing(row)
  }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (editing === 'new') await api.post('/admin/content', form)
      else await api.put(`/admin/content/${editing.id}`, form)
      setEditing(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (row) => {
    if (!confirm(`Delete "${row.title}"? Learner progress on this item will also be removed.`)) return
    await api.del(`/admin/content/${row.id}`)
    load()
  }

  if (!rows) return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  return (
    <div>
      <div className="row-between wrap">
        <div>
          <h1 style={{ fontSize: 26 }}>Content management</h1>
          <p className="muted">Curated resources per phase. Topic, depth and type feed the WDM recommender.</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}>
          + Add content
        </button>
      </div>

      <div className="card mt-2 table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Track · Phase</th>
              <th>Title</th>
              <th>Type</th>
              <th>Source</th>
              <th>Topic</th>
              <th>Depth</th>
              <th>Active</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} style={{ opacity: c.active ? 1 : 0.5 }}>
                <td className="small">
                  {c.track_name}
                  <div className="muted">
                    {c.phase_name} (P{phases.find((p) => p.id === c.phase_id)?.phase_order || '?'})
                  </div>
                </td>
                <td>
                  <span style={{ marginRight: 6 }}>{TYPE_ICONS[c.resource_type]}</span>
                  <a href={c.url} target="_blank" rel="noreferrer" className="small">
                    {c.title.length > 44 ? c.title.slice(0, 44) + '…' : c.title}
                  </a>
                </td>
                <td><span className="badge badge-gray">{TYPE_LABEL[c.resource_type]}</span></td>
                <td className="small">{c.source}</td>
                <td><span className="badge badge-violet">{c.topic}</span></td>
                <td className="small">{c.depth}/5</td>
                <td>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={async () => {
                      await api.put(`/admin/content/${c.id}`, { active: c.active ? 0 : 1 })
                      load()
                    }}
                  >
                    {c.active ? 'Active' : 'Hidden'}
                  </button>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>
                    Edit
                  </button>{' '}
                  <button className="btn btn-danger btn-sm" onClick={() => remove(c)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan="8">
                  <Empty icon="📚" title="No content yet" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Add content item' : 'Edit content item'} onClose={() => setEditing(null)} wide>
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={save}>
            <div className="grid grid-2">
              <div className="field">
                <label htmlFor="resource-phase">Phase</label>
                <select id="resource-phase" value={form.phase_id} onChange={(e) => setForm({ ...form, phase_id: e.target.value })}>
                  {phases.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.track_name} · {p.name} (P{p.phase_order})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="resource-type">Type</label>
                <select id="resource-type" value={form.resource_type} onChange={(e) => setForm({ ...form, resource_type: e.target.value })}>
                  <option value="video">Video</option>
                  <option value="article">Article</option>
                  <option value="practice">Practice</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="resource-title">Title</label>
              <input id="resource-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="resource-url">URL</label>
              <input id="resource-url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} required placeholder="https://…" />
            </div>
            <div className="grid grid-3">
              <div className="field">
                <label htmlFor="resource-source">Source</label>
                <input
                  id="resource-source" value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  placeholder="MDN Web Docs / YouTube / …"
                />
              </div>
              <div className="field">
                <label htmlFor="resource-topic">Topic (WDM tag)</label>
                <input id="resource-topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} required placeholder="e.g. pointers" />
              </div>
              <div className="field">
                <label htmlFor="resource-depth">Depth (1–5)</label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  id="resource-depth" value={form.depth}
                  onChange={(e) => setForm({ ...form, depth: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="resource-order">Sort order</label>
              <input id="resource-order" type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save content'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
