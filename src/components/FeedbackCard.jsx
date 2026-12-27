import { speakingKey } from '../srs.js'

export default function FeedbackCard({ feedback, level, onSaveSrs, onAddToMatrix, speech }) {
  if (!feedback) return null

  const items = [
    ...(feedback.topErrors || []).map((e) => ({ ...e, kindLabel: 'Error' })),
    ...(feedback.spanishCalques || []).map((e) => ({ ...e, kindLabel: 'Calco ES' })),
  ]

  return (
    <div className="card panel-card feedback-card">
      <div className="panel-head">
        <h3>Feedback de cierre</h3>
        <span className="badge">{level}</span>
      </div>

      {(feedback.summaryEs || feedback.whatWorkedEs) && (
        <p className="feedback-summary">{feedback.summaryEs || feedback.whatWorkedEs}</p>
      )}

      {feedback.usedPatterns?.length > 0 && (
        <div className="feedback-block">
          <span className="cs-title">Patrones de la matriz usados:</span>
          <div className="pattern-chips">
            {feedback.usedPatterns.map((p) => (
              <span className="status-chip status-known" key={p}>{p}</span>
            ))}
          </div>
        </div>
      )}

      {feedback.naturalVersion && (
        <div className="feedback-rewrite">
          <span className="cs-title">Versión natural:</span>
          <p className="rewrite-text">{feedback.naturalVersion}</p>
          <div className="actions-row">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => speech.speak(feedback.naturalVersion)}
            >
              Escuchar
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() =>
                onSaveSrs(speakingKey(feedback.naturalVersion), 'speaking', {
                  text: feedback.naturalVersion,
                  level,
                  source: 'rewrite',
                })
              }
            >
              + Al SRS
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => onAddToMatrix({ en: feedback.naturalVersion, es: 'reescritura IA' })}
            >
              + A la matriz
            </button>
          </div>
        </div>
      )}

      {feedback.c1Version && (
        <div className="feedback-rewrite">
          <span className="cs-title">Versión C1:</span>
          <p className="rewrite-text rewrite-c1">{feedback.c1Version}</p>
          <div className="actions-row">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => speech.speak(feedback.c1Version)}
            >
              Escuchar
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() =>
                onSaveSrs(speakingKey(feedback.c1Version), 'speaking', {
                  text: feedback.c1Version,
                  level: 'C1',
                  source: 'rewrite-c1',
                })
              }
            >
              + Al SRS
            </button>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="feedback-errors">
          <span className="cs-title">Top ajustes para la próxima:</span>
          {items.map((err, idx) => (
            <div className="error-item" key={`${err.heard}-${idx}`}>
              <div className="panel-head">
                <span className="kind-chip kind-wb">{err.kindLabel}</span>
                {err.better && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() =>
                      onSaveSrs(speakingKey(err.better), 'speaking', {
                        text: err.better,
                        es: err.whyEs || '',
                        level,
                        source: 'error-fix',
                      })
                    }
                  >
                    + Guardar corrección
                  </button>
                )}
              </div>
              {err.heard && <p className="error-heard">Dijiste: {err.heard}</p>}
              {err.better && <p className="error-better">Mejor: {err.better}</p>}
              {err.whyEs && <p className="muted small">{err.whyEs}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
