import { Link } from 'react-router-dom'
import Icon, { Brand } from './Icon.jsx'
import LearningPath from './LearningPath.jsx'

export default function AuthAside() {
  return <aside className="auth-aside"><Link to="/" className="brand"><Brand /></Link><div className="auth-aside-copy"><span className="eyebrow">A PATH TO YOUR POTENTIAL</span><h2>Your next skill.<br /><em>One step closer.</em></h2><p>A little structure, the right resources, and a reason to keep going. Your programming journey starts here.</p></div><LearningPath compact /><div className="auth-aside-footer"><Icon name="book" size={16} /> Learn with purpose. Progress with confidence.</div></aside>
}
