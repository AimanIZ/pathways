import { useTheme } from '../context/ThemeContext.jsx'
import Icon from './Icon.jsx'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  return (
    <button type="button" className="theme-toggle" aria-label="Dark theme" aria-pressed={dark}
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggleTheme}>
      <span className="theme-thumb">
        <Icon name={dark ? 'moon' : 'sun'} size={14} />
      </span>
    </button>
  )
}
