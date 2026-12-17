/**
 * Tiny API client — all calls go to /api (Vite proxies to the Express server).
 * The JWT is kept in localStorage and attached as a Bearer token.
 */
const TOKEN_KEY = 'progression_token'
const USER_KEY = 'progression_user'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('quiz_')) sessionStorage.removeItem(key)
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  let data = {}
  try {
    data = await res.json()
  } catch {
    /* non-JSON response */
  }
  if (!res.ok) {
    if (res.status === 401 && token && !['/auth/login', '/auth/register', '/auth/demo/login'].includes(path) && getToken() === token) {
      clearSession()
      window.dispatchEvent(new Event('progression:unauthorized'))
    }
    const err = new Error(data.error || data.gate?.message || `Request failed (${res.status})`)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body: body ?? {} }),
  put: (p, body) => request(p, { method: 'PUT', body: body ?? {} }),
  del: (p) => request(p, { method: 'DELETE' })
}
