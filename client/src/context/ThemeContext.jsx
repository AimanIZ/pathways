import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext(null)
const preferenceKey = 'pathways-theme'
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')

function readPreference() {
  try {
    const value = localStorage.getItem(preferenceKey)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function getTheme() {
  return readPreference() ?? (systemTheme.matches ? 'dark' : 'light')
}

document.documentElement.dataset.theme = getTheme()

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getTheme)

  useEffect(() => {
    const update = () => setTheme(getTheme())
    systemTheme.addEventListener('change', update)
    window.addEventListener('storage', update)
    return () => {
      systemTheme.removeEventListener('change', update)
      window.removeEventListener('storage', update)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem(preferenceKey, next) } catch { /* Keep the choice for this page. */ }
    setTheme(next)
  }

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
