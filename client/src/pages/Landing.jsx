import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import Icon, { Brand } from '../components/Icon.jsx'
import LearningPath from '../components/LearningPath.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

const features = [
  { icon: 'path', title: 'Follow a curriculum', body: 'Build from fundamentals to practical projects with curated videos, articles and exercises.' },
  { icon: 'target', title: 'Prove your understanding', body: 'Pass a competency quiz to unlock the next phase of your track.' },
  { icon: 'spark', title: 'Know what to revisit', body: 'Get ranked recommendations after a failed attempt and see how each resource was scored.' },
]

export default function Landing() {
  const [tracks, setTracks] = useState(null)
  const [trackError, setTrackError] = useState('')
  const { isUser, user } = useAuth()
  const home = user?.role === 'admin' ? '/admin' : '/app'

  useEffect(() => {
    api.get('/tracks').then(({ tracks }) => setTracks(tracks)).catch(err => setTrackError(err.message))
  }, [])

  return (
    <div className="landing">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <nav className="landing-nav" aria-label="Main navigation">
        <div className="landing-nav-inner">
          <Link to="/" className="brand"><Brand /></Link>
          <div className="landing-nav-links"><a href="#how-it-works">How it works</a><a href="#tracks">Learning tracks</a></div>
          <div className="landing-nav-actions">
            <ThemeToggle />
            {isUser ? <Link to={home} className="btn btn-primary">My workspace <Icon name="arrow" size={17} /></Link> : <>
              <Link to="/login" className="landing-login">Log in</Link>
              <Link to="/register" className="btn btn-primary">Get started <Icon name="arrow" size={17} /></Link>
            </>}
          </div>
        </div>
      </nav>
      <main id="main-content" tabIndex={-1}>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="eyebrow"><Icon name="code" size={16} /> Programming learning platform</span>
            <h1>Learn to code.<em>Build real skills.</em></h1>
            <p>Study C Programming or Web Development at your own pace. Pass phase quizzes to progress, and get targeted recommendations when you need more practice.</p>
            <div className="hero-actions">
              <Link to={isUser ? home : '/register'} className="btn btn-primary btn-lg">
                {isUser ? 'Open workspace' : 'Start learning'} <Icon name="arrow" size={19} />
              </Link>
              <a href="#tracks" className="text-link">Explore tracks <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <div className="landing-hero-visual"><LearningPath /></div>
        </section>
        <section id="how-it-works" className="landing-section">
          <div className="section-heading"><h2>How Pathways works</h2></div>
          <div className="learning-features">
            {features.map(feature => (
              <article className="learning-feature" key={feature.icon}>
                <div className="feature-top"><span className="feature-icon"><Icon name={feature.icon} size={23} /></span></div>
                <h3>{feature.title}</h3><p>{feature.body}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="tracks" className="landing-section tracks-section">
          <div className="section-heading">
            <h2>Choose a learning track</h2>
            <p>Each track takes you from foundations through core concepts to applied practice.</p>
          </div>
          {trackError && <p className="alert alert-error" role="alert">{trackError}</p>}
          {!tracks && !trackError && <p role="status">Loading learning tracks…</p>}
          {tracks?.length === 0 && <p className="muted">No learning tracks are available.</p>}
          <div className="grid grid-2">
            {tracks?.map((track, i) => (
              <article className={`landing-track track-colour-${i % 2}`} key={track.id}>
                <div className="track-art" aria-hidden="true">
                  <span className="track-code-art"><small>{i === 0 ? '#include <stdio.h>' : '<main>'}</small>
                    <b>{i === 0 ? 'C' : '</>'}</b>
                  </span>
                </div>
                <div className="landing-track-content">
                  <div className="row-between wrap"><h3>{track.name}</h3><span className="badge badge-gray">{track.phases.length} phases</span></div>
                  <p>{track.description}</p>
                  <Link to={isUser ? `/app/track/${track.id}` : '/register'} className="track-explore">Explore this track <Icon name="arrow" size={19} /></Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer"><Link to="/" className="brand"><Brand /></Link><span>Final Year Project · 2026</span></footer>
    </div>
  )
}
