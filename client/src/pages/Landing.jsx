import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import Icon, { Brand } from '../components/Icon.jsx'
import LearningPath from '../components/LearningPath.jsx'

const features = [
  { icon: 'path', number: '01', title: 'A path, not a pile of tutorials.', body: 'Follow three clear phases, from the foundations to putting your knowledge into practice.' },
  { icon: 'target', number: '02', title: 'Progress you can prove.', body: 'Test your understanding with competency quizzes before taking on the next phase.' },
  { icon: 'spark', number: '03', title: 'A better way to try again.', body: 'Get resource recommendations based on the topics you missed, with a clear explanation of each choice.' },
]
const fallbackTracks = [
  { id: 1, name: 'C Programming', description: 'Understand the building blocks. Explore variables, functions, pointers and the ideas behind efficient programs.' },
  { id: 2, name: 'Web Development', description: 'Turn your ideas into experiences. Start with HTML, CSS and JavaScript, then explore interactive web applications.' },
]

export default function Landing() {
  const [tracks, setTracks] = useState([])
  const { isUser, user } = useAuth()
  const home = user?.role === 'admin' ? '/admin' : '/app'
  useEffect(() => { api.get('/tracks').then(({ tracks }) => setTracks(tracks)).catch(() => {}) }, [])
  return <div className="landing">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <nav className="landing-nav" aria-label="Main navigation"><div className="landing-nav-inner"><Link to="/" className="brand"><Brand /></Link><div className="landing-nav-links"><a href="#how-it-works">How it works</a><a href="#tracks">Learning tracks</a></div><div className="landing-nav-actions">{isUser ? <Link to={home} className="btn btn-primary">My workspace <Icon name="arrow" size={17} /></Link> : <><Link to="/login" className="landing-login">Log in</Link><Link to="/register" className="btn btn-primary">Get started <Icon name="arrow" size={17} /></Link></>}</div></div></nav>
    <main id="main-content">
      <section className="landing-hero"><div className="landing-hero-copy"><span className="eyebrow"><span className="live-dot" /> LESS GUESSWORK. MORE GROWTH.</span><h1>Learn with<br />direction.<br /><em>Build with confidence.</em></h1><p>Find your way from “where do I start?” to “I made this.” Structured programming tracks, curated resources, and progress you earn one phase at a time.</p><div className="hero-actions"><Link to={isUser ? home : '/register'} className="btn btn-primary btn-lg">{isUser ? 'Continue your journey' : 'Find your starting point'}<Icon name="arrow" size={19} /></Link><a href="#how-it-works" className="text-link">See how it works <span>↗</span></a></div><div className="hero-footnote"><span className="mini-check"><Icon name="check" size={13} /></span> Free to learn <span className="footnote-separator" /> Your pace, your progress</div></div><div className="landing-hero-visual"><span className="hero-orbit orbit-one" /><span className="hero-orbit orbit-two" /><div className="floating-code">&lt;your_future /&gt;</div><LearningPath /><div className="floating-note"><span><Icon name="spark" size={20} /></span><div><strong>Every step adds up.</strong><small>Keep your curiosity moving.</small></div></div></div></section>
      <div className="resource-strip"><span>GOOD RESOURCES. ONE CLEAR PATH.</span><div>freeCodeCamp<span>MDN Web Docs</span>YouTube<span>GeeksforGeeks</span></div></div>
      <section id="how-it-works" className="landing-section"><div className="section-heading"><div><span className="eyebrow">BUILT AROUND YOUR NEXT STEP</span><h2>Make learning<br /><em>lead somewhere.</em></h2></div><p>You bring the curiosity. We bring the structure to turn it into something you can use.</p></div><div className="learning-features">{features.map(feature => <article className="learning-feature" key={feature.number}><div className="feature-top"><span className="feature-icon"><Icon name={feature.icon} size={25} /></span><span>{feature.number}</span></div><h3>{feature.title}</h3><p>{feature.body}</p></article>)}</div></section>
      <section id="tracks" className="landing-section tracks-section"><div className="section-heading"><div><span className="eyebrow">PICK A DIRECTION</span><h2>Big possibilities.<br /><em>Two places to begin.</em></h2></div><p>Three phases in every track.<br />Foundations. Core concepts. Applied practice.</p></div><div className="grid grid-2">{(tracks.length ? tracks : fallbackTracks).map((track, i) => <article className={`landing-track track-colour-${i % 2}`} key={track.id}><div className="track-art"><span className="track-art-label">PATHWAY / {String(i + 1).padStart(2, '0')}</span><span className="track-code-art" aria-hidden="true">{i === 0 ? <><small>#include &lt;possibility.h&gt;</small><b>C<span>_</span></b></> : <><small>&lt;build something great&gt;</small><b>&lt;<span>/</span>&gt;</b></>}</span><span className="track-art-tag"><Icon name={i === 0 ? 'code' : 'globe'} size={15} />{i === 0 ? 'Think like a programmer' : 'Create for the web'}</span></div><div className="landing-track-content"><div className="row-between"><h3>{track.name}</h3><span className="badge badge-gray">3 phases</span></div><p>{track.description}</p><Link to={isUser ? `/app/track/${track.id}` : '/register'} className="track-explore">Explore this track <Icon name="arrow" size={19} /></Link></div></article>)}</div></section>
      <section className="landing-cta"><span className="eyebrow">YOUR NEXT CHAPTER</span><h2>You don’t need it all figured out.<br /><em>Just take the first step.</em></h2><Link to={isUser ? home : '/register'} className="btn btn-lime btn-lg">{isUser ? 'Open your workspace' : 'Start your learning journey'}<Icon name="arrow" /></Link><span className="cta-small">A clear path. A curious mind. A little progress every day.</span></section>
    </main>
    <footer className="landing-footer"><Link to="/" className="brand"><Brand subtitle="Progress with purpose." /></Link><span>Programming skill development, one phase at a time.</span><span>Final Year Project · 2026</span></footer>
  </div>
}
