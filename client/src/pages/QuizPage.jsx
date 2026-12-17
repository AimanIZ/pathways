import { useEffect, useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'

const LETTERS = ['A', 'B', 'C', 'D']

export default function QuizPage() {
  const { trackId, phaseId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const storageKey = `quiz_${user.id}_${phaseId}`
  const [quiz, setQuiz] = useState(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
      return cached?.session_id && cached.phase.id === Number(phaseId) ? cached : null
    } catch {
      return null
    }
  })
  const [answers, setAnswers] = useState({})
  const [idx, setIdx] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [roadmap, setRoadmap] = useState(null)

  // If the user lands here directly (no pre-fetched quiz), fetch one.
  useEffect(() => {
    let active = true
    if (!quiz) {
      api
        .get(`/phases/${phaseId}/quiz`)
        .then((d) => {
          if (!active) return
          if (d.gate && !d.gate.allowed) {
            setError(d.gate.message || 'Quiz is not available yet.')
            return
          }
          sessionStorage.setItem(storageKey, JSON.stringify(d))
          setAnswers({})
          setIdx(0)
          setSeconds(0)
          setError('')
          setQuiz(d)
        })
        .catch((e) => { if (active) setError(e.message) })
    }
    return () => { active = false }
  }, [quiz, phaseId, storageKey])

  // Timer
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])

  const questions = useMemo(() => quiz?.questions || [], [quiz])
  const current = questions[idx]
  const answeredCount = Object.keys(answers).length
  const allAnswered = questions.length > 0 && answeredCount === questions.length

  useEffect(() => {
    if (quiz?.gate?.reason !== 'ready') return
    let active = true
    api.get(`/tracks/${encodeURIComponent(trackId)}`).then(({ phases }) => {
      if (active) setRoadmap({ session: quiz.session_id, phases })
    }).catch(() => {})
    return () => { active = false }
  }, [quiz, trackId])

  const pick = (text) => setAnswers((a) => ({ ...a, [current.id]: text }))

  const prepareDemo = async (correctCount) => {
    setPreparing(true)
    setError('')
    try {
      const { answers: prepared } = await api.post(`/phases/${phaseId}/quiz/demo-answers`, {
        session_id: quiz.session_id, correctCount
      })
      setAnswers(prepared)
      setIdx(questions.length - 1)
    } catch (error) {
      setError(error.message)
    } finally {
      setPreparing(false)
    }
  }

  const submit = async () => {
    if (!allAnswered) return
    setBusy(true)
    setError('')
    try {
      const result = await api.post(`/phases/${phaseId}/quiz/submit`, {
        session_id: quiz.session_id,
        answers,
        timeTakenSeconds: seconds
      })
      sessionStorage.removeItem(storageKey)
      const next = result.nextPhase
      const newlyAvailable = result.passed && next && roadmap?.session === quiz.session_id &&
        roadmap.phases.some(phase => phase.id === next.id && phase.status === 'locked')
      navigate(`/app/track/${trackId}/phase/${phaseId}/result/${result.attempt_id}`, {
        state: newlyAvailable ? { unlockedPhaseId: next.id } : undefined
      })
    } catch (e) {
      setError(e.message)
      if ([404, 409].includes(e.status)) {
        sessionStorage.removeItem(storageKey)
        setQuiz(null)
      }
      setBusy(false)
    }
  }

  if (error && !quiz)
    return (
      <div className="page-narrow" style={{ paddingTop: 40 }}>
        <div className="alert alert-error">{error}</div>
        <Link to={`/app/track/${trackId}/phase/${phaseId}`} className="btn btn-ghost">
          ← Back to phase
        </Link>
      </div>
    )
  if (!quiz)
    return <div className="fullpage-center" style={{ minHeight: 400 }}><div className="spinner" /></div>

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')

  return (
    <div>
      <div className="quiz-card">
        {user.demonstration && (
          <div className="alert alert-info">
            <p>Prepare a demonstration attempt, then submit it using the quiz button.</p>
            <div className="row wrap">
              {[4, 6, 7, 10].map(score => (
                <button key={score} type="button" className="btn btn-ghost btn-sm"
                  disabled={preparing || busy} onClick={() => prepareDemo(score)}>
                  Prepare {score}/10
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="row-between mb-2">
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>
              {quiz.phase.name} · competency quiz
            </h2>
            <span className="muted small answer-count">
              Question {idx + 1} of {questions.length} · pass mark {quiz.phase.pass_score}%
            </span>
          </div>
          <span className="quiz-timer">⏱ {mm}:{ss}</span>
        </div>

        <div className="quiz-progress" aria-label={`${answeredCount} of ${questions.length} questions answered`}>
          {questions.map((q, i) => (
            <div
              key={q.id}
              className={`seg ${answers[q.id] !== undefined ? 'done' : i === idx ? 'current' : ''}`}
            />
          ))}
        </div>

        {current && (
          <div className="card card-pad question-panel" style={{ padding: 26 }}>
            <div key={current.id} className="q-text question-panel">{current.question}</div>
            {current.options.map((opt, i) => (
              <button
                key={i}
                className={`opt ${answers[current.id] === opt ? 'selected' : ''}`}
                aria-pressed={answers[current.id] === opt}
                onClick={() => pick(opt)}
              >
                <span className="opt-letter">{LETTERS[i]}</span>
                <span>{opt}</span>
              </button>
            ))}
            {error && <div className="alert alert-error mt-2" style={{ marginBottom: 0 }}>{error}</div>}
            <div className="row-between mt-3">
              <button className="btn btn-ghost" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}>
                ← Previous
              </button>
              {idx < questions.length - 1 ? (
                <button className="btn btn-primary" onClick={() => setIdx((i) => i + 1)}>
                  Next →
                </button>
              ) : (
                <button className="btn btn-emerald btn-lg" onClick={submit} disabled={!allAnswered || busy || preparing}>
                  {busy ? 'Scoring…' : allAnswered ? 'Submit answers ✓' : `Answer all ${questions.length} questions`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
