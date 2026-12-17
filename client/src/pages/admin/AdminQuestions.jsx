import { useEffect, useState } from 'react'
import { api } from '../../api/client.js'
import { Modal, Empty } from '../../components/ui.jsx'

const LETTERS = ['A', 'B', 'C', 'D']
const BLANK = {
  phase_id: '',
  question_text: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_index: 0,
  topic: ''
}

export default function AdminQuestions() {
  const [rows, setRows] = useState(null)
  const [phases, setPhases] = useState([])
  const [filter, setFilter] = useState(0)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(BLANK)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api.get('/admin/questions').then(({ questions }) => setRows(questions)).catch((e) => setError(e.message))
  useEffect(() => {
    load()
    api.get('/admin/phases-list').then(({ phases }) => setPhases(phases)).catch(() => {})
  }, [])

  const visible = rows?.filter((q) => !filter || q.phase_id === filter) || []
  const perPhase = (id) => (rows || []).filter((q) => q.phase_id === id).length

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
      if (editing === 'new') await api.post('/admin/questions', form)
      else await api.put(`/admin/questions/${editing.id}`, form)
      setEditing(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (row) => {
    if (!confirm('Delete this question? It will no longer appear in quizzes.')) return
    await api.del(`/admin/questions/${row.id}`)
    load()
  }

  if (!rows) return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  return (
    <div>
      <div className="row-between wrap">
        <div>
          <h1 style={{ fontSize: 26 }}>Quiz question bank</h1>
          <p className="muted">
            Questions are drawn at random per quiz attempt. Correct answer index: A=0, B=1, C=2, D=3.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openNew}>
          + Add question
        </button>
      </div>

      <div className="card mt-2" style={{ padding: 12 }}>
        <select className="btn btn-ghost" aria-label="Filter questions by phase" value={filter} onChange={(e) => setFilter(Number(e.target.value))} style={{ cursor: 'pointer' }}>
          <option value={0}>All phases ({rows.length})</option>
          {phases.map((p) => (
            <option key={p.id} value={p.id}>
              {p.track_name} · {p.name} — {perPhase(p.id)} questions
            </option>
          ))}
        </select>
      </div>

      <div className="card mt-2 table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Phase</th>
              <th>Question</th>
              <th>Correct</th>
              <th>Topic</th>
              <th>Active</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((q) => {
              const opts = [q.option_a, q.option_b, q.option_c, q.option_d]
              return (
                <tr key={q.id} style={{ opacity: q.active ? 1 : 0.5 }}>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>
                    {q.track_name}
                    <div className="muted">{q.phase_name}</div>
                  </td>
                  <td className="small" style={{ maxWidth: 340 }}>
                    {q.question_text.length > 70 ? q.question_text.slice(0, 70) + '…' : q.question_text}
                  </td>
                  <td>
                    <span className="badge badge-emerald">
                      {LETTERS[q.correct_index]} · {opts[q.correct_index].slice(0, 22)}
                      {opts[q.correct_index].length > 22 ? '…' : ''}
                    </span>
                  </td>
                  <td><span className="badge badge-violet">{q.topic}</span></td>
                  <td>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={async () => {
                        await api.put(`/admin/questions/${q.id}`, { active: q.active ? 0 : 1 })
                        load()
                      }}
                    >
                      {q.active ? 'Active' : 'Hidden'}
                    </button>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(q)}>
                      Edit
                    </button>{' '}
                    <button className="btn btn-danger btn-sm" onClick={() => remove(q)}>
                      Delete
                    </button>
                  </td>
                </tr>
              )
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan="6">
                  <Empty icon="❓" title="No questions in this phase yet" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Add question' : 'Edit question'} onClose={() => setEditing(null)} wide>
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={save}>
            <div className="field">
              <label htmlFor="question-phase">Phase</label>
              <select id="question-phase" value={form.phase_id} onChange={(e) => setForm({ ...form, phase_id: e.target.value })}>
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.track_name} · {p.name} (P{p.phase_order})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="question-prompt">Question</label>
              <textarea id="question-prompt" rows="3" value={form.question_text} onChange={(e) => setForm({ ...form, question_text: e.target.value })} required />
            </div>
            <div className="grid grid-2">
              {['option_a', 'option_b', 'option_c', 'option_d'].map((k, i) => (
                <div className="field" key={k}>
                  <label htmlFor={`question-${k}`}>
                    Option {LETTERS[i]} {Number(form.correct_index) === i && <span className="badge badge-emerald">correct</span>}
                  </label>
                  <input
                    id={`question-${k}`} value={form[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                    required
                    placeholder={`Option ${LETTERS[i]}`}
                  />
                </div>
              ))}
            </div>
            <div className="grid grid-2">
              <div className="field">
                <label htmlFor="question-answer">Correct option</label>
                <select id="question-answer" value={form.correct_index} onChange={(e) => setForm({ ...form, correct_index: Number(e.target.value) })}>
                  {LETTERS.map((l, i) => (
                    <option key={l} value={i}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="question-topic">Topic tag (WDM)</label>
                <input id="question-topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} required placeholder="e.g. pointers" />
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save question'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
