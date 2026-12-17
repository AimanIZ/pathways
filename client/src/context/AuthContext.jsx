import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api, getToken, getStoredUser, saveSession, clearSession } from '../api/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getToken() ? getStoredUser() : null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))

  // Validate the stored token on first load.
  useEffect(() => {
    const clearUser = () => setUser(null)
    window.addEventListener('progression:unauthorized', clearUser)
    let active = true
    const token = getToken()
    if (token) api
      .get('/auth/me')
      .then(({ user }) => {
        if (active && getToken() === token) { saveSession(token, user); setUser(user) }
      })
      .catch((error) => {
        if (active && error.status === 401 && getToken() === token) { clearSession(); setUser(null) }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false; window.removeEventListener('progression:unauthorized', clearUser) }
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password })
    saveSession(data.token, data.user)
    setUser(data.user)
    return data.user
  }, [])

  const loginForPresentation = useCallback(async (code) => {
    const { token, user } = await api.post('/auth/demo/login', { code })
    clearSession()
    saveSession(token, user)
    setUser(user)
    return user
  }, [])

  const register = useCallback(async (name, email, password) => {
    const data = await api.post('/auth/register', { name, email, password })
    saveSession(data.token, data.user)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
  }, [])

  const updateUser = useCallback((changes) => {
    setUser(current => {
      if (!current) return current
      const next = { ...current, ...changes }
      const token = getToken()
      if (token) saveSession(token, next)
      return next
    })
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, loginForPresentation, register, logout, updateUser, isUser: Boolean(user) }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
