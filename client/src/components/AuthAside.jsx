import { Link } from 'react-router-dom'
import { Brand } from './Icon.jsx'
import LearningPath from './LearningPath.jsx'
import ThemeToggle from './ThemeToggle.jsx'

export default function AuthAside() {
  return (
    <aside className="auth-aside">
      <div className="auth-brand-row row-between">
        <Link to="/" className="brand"><Brand /></Link>
        <ThemeToggle />
      </div>
      <div className="auth-aside-copy">
        <h2>Learn at your pace.<br /><em>Progress as you pass.</em></h2>
        <p>Study a phase, take its competency quiz, and use your results to plan what to practise next.</p>
      </div>
      <LearningPath compact />
    </aside>
  )
}
