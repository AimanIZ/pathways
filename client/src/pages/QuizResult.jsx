import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client.js'

const CRITERIA_SHORT = {
  'Topic match': 'Topic match',
  'Depth for your attempt count': 'Depth fit',
  'Fit with time you spent on content': 'Time fit',
  'Fit with this phase level': 'Phase fit'
}

export default function QuizResult() {
  const { trackId, phaseId, attemptId } = useParams()
  const path = `/phases/${encodeURIComponent(phaseId)}/attempts/${encodeURIComponent(attemptId)}?trackId=${encodeURIComponent(trackId)}`
  return <SavedQuizResult key={path} path={path} trackId={trackId} phaseId={phaseId} />
}

function SavedQuizResult({ path, trackId, phaseId }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [r, setResult] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get(path)
      .then(result => { if (active) setResult(result) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [path])

  if (!r && !error) return <p role="status">Loading quiz result…</p>

  if (!r)
    return (
      <div className="page-narrow" style={{ paddingTop: 40 }}>
        <div className="alert alert-info" role="alert">{error}</div>
        <Link className="btn btn-primary" to={`/app/track/${trackId}/phase/${phaseId}`}>
          Back to phase
        </Link>
      </div>
    )

  const { passed, percentage, score, total, pass_score, nextPhase, trackComplete, wdm } = r
  const pct = percentage
  const showUnlock = passed && nextPhase && state?.unlockedPhaseId === nextPhase.id

  return (
    <div className="page-narrow">
      <div className={`card card-pad result-panel ${passed ? 'result-passed' : 'result-failed'}`}>
        <div
          className={`score-ring ${passed ? 'ring-pass' : 'ring-fail'}`}
          style={{ '--pct': `${pct * 3.6}deg` }}
        >
          <div className="inner">
            <div>
              <div className={`n ${passed ? 'tone-emerald' : 'tone-red'}`}>{pct}%</div>
              <div className="l">
                {score}/{total} correct
              </div>
            </div>
          </div>
        </div>
        {passed ? (
          <>
            <h1 style={{ fontSize: 26, color: 'var(--emerald)' }}>
              🎉 {trackComplete ? 'Track complete!' : 'Gate passed!'}
            </h1>
            <p className="muted" style={{ maxWidth: 460, margin: '0 auto 20px' }}>
              {trackComplete
                ? 'You passed every competency gate in this track.'
                : nextPhase ? `You passed the quiz. You can continue to ${nextPhase.name}.` : 'You passed the quiz.'}
            </p>
            {pass_score != null && <p className="muted small">Pass mark {pass_score}%</p>}
            {showUnlock && (
              <p className="alert alert-success unlock-notice" role="status">{nextPhase.name} is now unlocked.</p>
            )}
            <div className="row result-actions">
              {nextPhase && (
                <Link to={`/app/track/${trackId}/phase/${nextPhase.id}`} className="btn btn-emerald btn-lg">
                  Continue to {nextPhase.name} →
                </Link>
              )}
              {trackComplete && (
                <Link to="/app/tracks" className="btn btn-primary btn-lg">
                  Start another track →
                </Link>
              )}
              {showUnlock && <Link className="btn btn-ghost btn-lg" to={`/app/track/${trackId}`}
                state={{ unlockedPhaseId: nextPhase.id }}>View roadmap</Link>}
              <Link to="/app" className="btn btn-ghost btn-lg">
                Dashboard
              </Link>
            </div>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 26, color: 'var(--red)' }}>Below the pass mark</h1>
            <p className="muted" style={{ maxWidth: 520, margin: '0 auto 20px' }}>
              {pass_score == null ? 'This attempt scored below the pass mark.' : <>You need <strong>{pass_score}%</strong> to pass.</>} {wdm
                ? 'The Weighted Decision Matrix analysed your attempt and picked resources to help close your gaps.'
                : 'Resource recommendations are unavailable for this saved attempt.'}
            </p>
            <button className="btn btn-primary btn-lg" onClick={() => navigate(`/app/track/${trackId}/phase/${phaseId}`)}>
              ← Back to phase material
            </button>
          </>
        )}
      </div>

      {wdm && (
        <div className="mt-3">
          <div className="row-between wrap">
            <h2 style={{ fontSize: 20 }}>🧠 Your WDM remedial plan</h2>
            <div className="row wrap small muted">
              <span className="badge badge-gray">Attempt #{wdm.context.attemptNumber}</span>
              <span className="badge badge-gray">
                {wdm.context.explored ? 'High time on content' : 'Limited time on content'}
              </span>
              {wdm.context.weakestTopics.length > 0 && (
                <span className="badge badge-red">weakest: {wdm.context.weakestTopics.join(', ')}</span>
              )}
            </div>
          </div>

          <div className="grid reco-grid">
            {wdm.recommendations.map((rec, i) => (
              <div className="reco-card" key={rec.content.id}>
                <span className="reco-rank">#{i + 1} · score {rec.composite.toFixed(2)}</span>
                <div className="badge badge-violet" style={{ marginBottom: 8 }}>
                  {rec.content.resource_type}
                </div>
                <strong style={{ fontSize: 14.5 }}>{rec.content.title}</strong>
                <div className="muted small" style={{ margin: '4px 0 2px' }}>{rec.content.source}</div>
                <p className="small" style={{ margin: '8px 0 0' }}>
                  <span className="tone-primary">Why: </span>
                  {rec.reason}.
                </p>
                <div className="reco-bar">
                  <div style={{ width: `${rec.composite * 100}%` }} />
                </div>
                <details className="breakdown mt-1">
                  <summary>Score breakdown (weights × criterion scores)</summary>
                  <table className="wdm-table">
                    <thead>
                      <tr>
                        <th>Criterion</th>
                        <th>Weight</th>
                        <th>Score</th>
                        <th>Weighted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(rec.breakdown).map(([label, d]) => (
                        <tr key={label}>
                          <td>{CRITERIA_SHORT[label] || label}</td>
                          <td className="num">{d.weight}</td>
                          <td className="num">
                            {d.score.toFixed(2)}
                            <meter className="criterion-meter" min="0" max="1" value={d.score}
                              aria-label={`${CRITERIA_SHORT[label] || label} score`} />
                          </td>
                          <td className="num">
                            {d.weighted.toFixed(2)}
                            <div className="weighted-bar" aria-hidden="true">
                              <span style={{ width: `${d.weighted * 100}%` }} />
                            </div>
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td><strong>Composite</strong></td>
                        <td className="num"><strong>1.00</strong></td>
                        <td />
                        <td className="num"><strong>{rec.composite.toFixed(2)}</strong></td>
                      </tr>
                    </tbody>
                  </table>
                </details>
                <a href={rec.content.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-block mt-2">
                  Study this resource ↗
                </a>
              </div>
            ))}
          </div>
          <p className="small muted mt-2">
            Transparent by design — the WDM weights are fixed and visible (topic match 0.35, depth fit 0.25, time fit
            0.25, phase fit 0.15), so you can always see <em>why</em> a resource was recommended.
          </p>
        </div>
      )}
    </div>
  )
}
