import { useState } from 'react'

export default function ExamAiCoachCard({
  feedback,
  models = [],
  currentModel = 'qwen3.5:0.8b',
  evaluating = false,
  speech,
  onReevaluate,
  onSaveErrorSrs,
}) {
  const [overrideModel, setOverrideModel] = useState('')
  const [savedKeys, setSavedKeys] = useState(() => new Set())
  const pickedModel = overrideModel || currentModel
  const isSmall = /0\.8b|1b|1\.5b/i.test(feedback?.model || pickedModel || '')

  return (
    <div className="card ai-coach-card beam-card">
      <span className="border-beam" aria-hidden="true" />
      <div className="ai-coach-head">
        <div>
          <div className="coach-eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            <span>
              DEVOLUCIÓN IA · {feedback?.source === 'ollama' ? feedback.model : 'RÚBRICA LOCAL'}
            </span>
          </div>
          <h3>Qué corregir para subir de nivel</h3>
        </div>

        {models.length > 0 && onReevaluate && (
          <div className="ai-coach-controls">
            <select
              className="input ai-model-select"
              value={pickedModel}
              onChange={(e) => setOverrideModel(e.target.value)}
              aria-label="Elegir modelo para re-evaluar"
            >
              {models.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-small btn-ai-rerun"
              onClick={() => onReevaluate(pickedModel)}
              disabled={evaluating}
            >
              {evaluating ? 'Analizando…' : 'Re-evaluar'}
            </button>
          </div>
        )}
      </div>

      {isSmall && feedback?.source === 'ollama' && (
        <p className="ai-warn-line">
          Nota honesta: <code>{feedback.model || pickedModel}</code> da una guía rápida. Para devolución IELTS precisa elegí <code>gemma4:31b-cloud</code> o <code>gpt-oss:20b</code> y tocá <strong>Re-evaluar</strong>.
        </p>
      )}

      {evaluating ? (
        <p className="ai-summary">Analizando tus respuestas con el examinador IA…</p>
      ) : (
        <>
          <p className="ai-summary">{feedback?.summaryEs}</p>

          {feedback?.corrections?.length > 0 && (
            <div className="ai-block">
              <span className="mono ai-subhead">CORRECCIONES PUNTUALES</span>
              <div className="ai-corrections">
                {feedback.corrections.map((c, idx) => (
                  <div className="ai-corr-row" key={`${c.original}-${idx}`}>
                    <div className="ai-corr-body">
                      {c.original && <p className="ai-corr-bad">− {c.original}</p>}
                      {c.better && <p className="ai-corr-good">✓ {c.better}</p>}
                      {c.whyEs && <p className="ai-corr-why">{c.whyEs}</p>}
                    </div>
                    {c.better && onSaveErrorSrs && (
                      <button
                        type="button"
                        className="btn btn-small btn-ai-ghost"
                        disabled={savedKeys.has(c.better)}
                        onClick={() => {
                          onSaveErrorSrs(c)
                          setSavedKeys((prev) => new Set(prev).add(c.better))
                        }}
                      >
                        {savedKeys.has(c.better) ? '✓ En SRS' : '+ SRS'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {feedback?.nextSteps?.length > 0 && (
            <div className="ai-block">
              <span className="mono ai-subhead">TU PLAN PARA MEJORAR</span>
              <ol className="ai-steps">
                {feedback.nextSteps.map((step, i) => (
                  <li key={`${step}-${i}`}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          {feedback?.upgradedWriting && (
            <div className="ai-block ai-upgrade">
              <div className="panel-head">
                <span className="mono ai-subhead">VERSIÓN MEJORADA (+1 BAND)</span>
                {speech && (
                  <button
                    type="button"
                    className="btn btn-small btn-ai-ghost"
                    onClick={() => speech.speak(feedback.upgradedWriting)}
                  >
                    Escuchar
                  </button>
                )}
              </div>
              <p className="ai-upgrade-text">{feedback.upgradedWriting}</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
