import { useEffect, useState } from 'react'
import { PLACEMENT_ITEMS, scorePlacement } from '../science.js'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1']

export default function PlacementModal({ onComplete, onApplyLevel, onClose }) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)

  const current = PLACEMENT_ITEMS[step] || null
  const pct = Math.round((step / PLACEMENT_ITEMS.length) * 100)

  const pick = (optIdx) => {
    if (!current || result) return
    const nextAnswers = { ...answers, [current.id]: optIdx }
    setAnswers(nextAnswers)
    if (step + 1 < PLACEMENT_ITEMS.length) {
      setStep(step + 1)
    } else {
      const scored = scorePlacement(nextAnswers)
      setResult(scored)
      onComplete?.(scored)
    }
  }

  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        onClose()
        return
      }
      if (result) return
      const n = Number(ev.key)
      if (n >= 1 && n <= 4 && current) {
        pick(n - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div
      className="celebration-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="placement-title"
      onClick={onClose}
    >
      <div className="review-modal placement-modal card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <div>
            <span className="mono muted small">DIAGNÓSTICO CEFR · A1 → C1</span>
            <h2 id="placement-title">
              {result ? `Tu punto de partida: ${result.recommended}` : `Pregunta ${step + 1} de ${PLACEMENT_ITEMS.length}`}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar diagnóstico">
            ×
          </button>
        </div>

        <div className="progress-track review-progress">
          <div className="progress-fill combo-fill-low" style={{ width: `${result ? 100 : pct}%` }} />
        </div>

        {!result && current && (
          <div className="placement-body">
            <div className="review-meta-row">
              <span className="badge">{current.level}</span>
              <span className="muted small">{current.focus}</span>
            </div>
            <p className="placement-prompt">{current.prompt}</p>
            <div className="placement-options">
              {current.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  className="placement-opt"
                  onClick={() => pick(idx)}
                >
                  <span className="mono opt-num">{idx + 1}</span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>
            <p className="muted small">
              Tip: elegí rápido por intuición, sin consultar reglas. Así el diagnóstico mide tu automatización real.
            </p>
          </div>
        )}

        {result && (
          <div className="placement-result">
            <div className="placement-summary-card">
              <span className="celebration-seal placement-seal">{result.recommended}</span>
              <div>
                <strong>{result.totalCorrect}/{result.totalItems} aciertos ({result.pct}%)</strong>
                <p className="muted small">
                  Recomendación científica: empezá en <strong>{result.recommended}</strong> (el primer nivel donde todavía no superás 2/3 con seguridad).
                </p>
              </div>
            </div>

            <div className="placement-bars">
              {LEVELS.map((lv) => {
                const info = result.byLevel[lv]
                const lvPct = info.total ? Math.round((info.correct / info.total) * 100) : 0
                return (
                  <div className="placement-bar-row" key={lv}>
                    <span className="mono placement-lv">{lv}</span>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${lvPct >= 67 ? 'combo-fill-goal' : lvPct >= 34 ? 'combo-fill-mid' : 'combo-fill-low'}`}
                        style={{ width: `${lvPct}%` }}
                      />
                    </div>
                    <span className="mono small">{info.correct}/{info.total}</span>
                  </div>
                )
              })}
            </div>

            {result.missedFocus.length > 0 && (
              <div className="placement-weak">
                <span className="mono muted small">PRIORIDADES DETECTADAS</span>
                <ul>
                  {result.missedFocus.slice(0, 4).map((m) => (
                    <li key={`${m.level}-${m.focus}`}>
                      <strong>[{m.level}] {m.focus}:</strong> {m.why}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="actions-row" style={{ marginTop: 6 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onApplyLevel?.(result.recommended, result.recommendedPresetId)
                  onClose()
                }}
              >
                Aplicar {result.recommended} y empezar
              </button>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Solo guardar resultado
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
