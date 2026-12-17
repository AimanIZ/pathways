import { useEffect, useState } from 'react'
import { api } from '../../api/client.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { Empty, fmtDate } from '../../components/ui.jsx'

export default function AdminUsers() {
  const { user: me } = useAuth()
  const [rows, setRows] = useState(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  const load = () => api.get('/admin/users').then(({ users }) => setRows(users)).catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [])

  const setRole = async (u, role) => {
    try {
      await api.put(`/admin/users/${u.id}`, { role })
      load()
    } catch (e) {
      alert(e.message)
    }
  }

  const remove = async (u) => {
    if (!confirm(`Delete account for ${u.name} (${u.email})? This removes all of their progress.`)) return
    try {
      await api.del(`/admin/users/${u.id}`)
      load()
    } catch (e) {
      alert(e.message)
    }
  }

  if (!rows) return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  const visible = rows.filter(
    (u) =>
      u.name.toLowerCase().includes(query.toLowerCase()) ||
      u.email.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div>
      <div className="row-between wrap">
        <div>
          <h1 style={{ fontSize: 26 }}>User management</h1>
          <p className="muted">{rows.length} accounts · promote learners to admin or remove accounts.</p>
        </div>
        <input
          className="admin-search"
          type="search"
          aria-label="Search users by name or email"
          placeholder="Search name or email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="card mt-2 table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Joined</th>
              <th>Last active</th>
              <th>Tracks</th>
              <th>Phases passed</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong className="small">
                    {u.name} {u.id === me.id && <span className="muted">(you)</span>}
                  </strong>
                  <div className="muted small">{u.email}</div>
                </td>
                <td>
                  <select
                    className="btn btn-ghost btn-sm"
                    value={u.role}
                    disabled={u.id === me.id}
                    onChange={(e) => setRole(u, e.target.value)}
                    style={{ cursor: 'pointer' }}
                  >
                    <option value="learner">learner</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td className="small">{fmtDate(u.created_at)}</td>
                <td className="small muted">{u.last_active_at ? fmtDate(u.last_active_at) : '—'}</td>
                <td>
                  <span className="badge badge-primary">{u.track_count || 0}</span>
                </td>
                <td>
                  <span className="badge badge-emerald">{u.phases_passed || 0}</span>
                </td>
                <td>
                  {u.role === 'learner' && u.id !== me.id && (
                    <button className="btn btn-danger btn-sm" onClick={() => remove(u)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan="7">
                  <Empty icon="👥" title="No users match your search" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
