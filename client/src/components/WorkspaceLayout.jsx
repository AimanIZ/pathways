import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import Icon, { Brand } from './Icon.jsx'

export default function WorkspaceLayout({ admin = false }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [location.pathname])
  useEffect(() => {
    if (!open) return
    const close = event => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])
  const links = admin ? [
    { to: '/admin', label: 'Overview', icon: 'grid', end: true },
    { to: '/admin/content', label: 'Learning content', icon: 'book' },
    { to: '/admin/questions', label: 'Question bank', icon: 'target' },
    { to: '/admin/users', label: 'Learners & users', icon: 'users' },
  ] : [
    { to: '/app', label: 'Dashboard', icon: 'grid', end: true },
    { to: '/app/tracks', label: 'Learning tracks', icon: 'book' },
    { to: '/app/notifications', label: 'Notifications', icon: 'bell' },
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin workspace', icon: 'users' }] : []),
  ]
  const current = links.find(link => link.end ? location.pathname === link.to : location.pathname.startsWith(link.to))
  const title = current?.label || (location.pathname.includes('/quiz') ? 'Competency quiz' : location.pathname.includes('/result') ? 'Your results' : 'Your learning path')
  const initials = (user?.name || 'Learner').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('')
  return <div className={`workspace ${admin ? 'admin-workspace' : ''}`}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    {open && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside id="workspace-navigation" className={`workspace-sidebar ${open ? 'is-open' : ''}`}>
      <Link to="/" className="brand"><Brand subtitle={admin ? 'The teaching workspace' : 'Your next chapter starts here'} /></Link>
      <button className="sidebar-close icon-button" aria-label="Close navigation" onClick={() => setOpen(false)}><Icon name="close" /></button>
      <div className="nav-section-label">{admin ? 'MANAGE YOUR PLATFORM' : 'YOUR WORKSPACE'}</div>
      <nav aria-label={admin ? 'Admin navigation' : 'Learner navigation'} className="workspace-nav">
        {links.map(link => <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => `workspace-link ${isActive ? 'active' : ''}`}><Icon name={link.icon} /><span>{link.label}</span><span className="nav-active-dot" /></NavLink>)}
      </nav>
      <div className="sidebar-note"><span className="note-icon"><Icon name={admin ? 'folder' : 'spark'} /></span><h3>{admin ? 'Build better learning.' : 'Small steps. Real skills.'}</h3><p>{admin ? 'Great resources make the next breakthrough possible.' : 'Your pace is personal. Keep showing up for your next breakthrough.'}</p><Link to={admin ? '/app' : '/app/tracks'}>{admin ? 'View learner workspace' : 'Find your next track'}<Icon name="arrow" size={16} /></Link></div>
      <div className="sidebar-profile"><span className="avatar">{initials}</span><div><strong>{user?.name}</strong><span>{admin ? 'Administrator' : 'Lifelong learner'}</span></div><button className="icon-button" aria-label="Log out" title="Log out" onClick={() => { logout(); navigate('/login') }}><Icon name="logout" size={18} /></button></div>
    </aside>
    <div className="workspace-body">
      <header className="workspace-topbar"><div className="row"><button className="icon-button mobile-menu" aria-label="Open navigation" aria-controls="workspace-navigation" aria-expanded={open} onClick={() => setOpen(true)}><Icon name="menu" /></button><span className="workspace-breadcrumb">{admin ? 'Platform' : 'Workspace'} <span>/</span> <strong>{title}</strong></span></div><div className="row"><span className="workspace-mode"><span />{admin ? 'Admin workspace' : 'Learning, at your pace'}</span><Link to={admin ? '/app' : '/app/notifications'} className="topbar-bell" aria-label={admin ? 'Open learner workspace' : 'Open notifications'}><Icon name={admin ? 'book' : 'bell'} size={19} /></Link></div></header>
      <main id="main-content" className="page workspace-content">
        {user?.demonstration && <div className="alert alert-info">FYP demonstration mode</div>}
        <Outlet />
      </main>
      <footer className="workspace-footer"><span>Make progress that means something.</span><span>Pathways · Built for curious minds</span></footer>
    </div>
  </div>
}
