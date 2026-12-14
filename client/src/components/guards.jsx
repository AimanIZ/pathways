import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

/** Redirects to /login when there is no session. */
export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="fullpage-center"><div className="spinner" /></div>
  if (!user) return <Navigate to="/login" replace />
  return children
}

/** Redirects to /app when the session is not an admin. */
export function RequireAdmin({ children }) {
  const { user } = useAuth()
  if (user?.role !== 'admin') return <Navigate to="/app" replace />
  return children
}
