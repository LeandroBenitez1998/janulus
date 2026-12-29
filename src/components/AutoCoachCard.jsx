const SOURCE_META = {
  practica: { label: 'Práctica', modeTag: 'texto' },
  dictado: { label: 'Dictado', modeTag: 'oído' },
  shadowing: { label: 'Shadowing', modeTag: 'transcripción' },
  srs: { label: 'Cola SRS', modeTag: 'texto' },
  workbook: { label: 'Workbook', modeTag: 'texto' },
}

export default function AutoCoachCard({
  enabled,
  status,
  review,
  visible,
  speech,
  onToggleEnabled,
  onDismiss,
}) {
  if (!visible || !review) return null

  const meta = SOURCE_META[review.source] || { label: 'Práctica', modeTag: 'texto' }
  const target = review.expected || review.better

  return (
    <aside
      className="auto-coach-card"
      role="status"
      aria-live="polite"
      aria-label="Revisión automática de Prof. Julian"
    >
      <div className="auto-coach-head">
        <div className="auto-coach-title-row">
          <span
            className={`auto-coach-dot ${status === 'loading' ? 'auto-coach-dot-busy' : status === 'offline' ? 'auto-coach-dot-off' : ''}`}
            aria-hidden="true"
          />
          <strong>Prof. Julian · {meta.label}</strong>
          <span className="auto-coach-tag">{meta.modeTag}</span>
          {typeof review.accuracy === 'number' && (
            <span className="mono auto-coach-acc">{review.accuracy}%</span>
          )}
          {review.missing?.length > 0 && (
            <span className="auto-coach-chip auto-coach-chip-miss">
              Faltó: {review.missing.join(', ')}
            </span>
          )}
          {review.extra?.length > 0 && (
            <span className="auto-coach-chip auto-coach-chip-extra">
              Sobró: {review.extra.join(', ')}
            </span>
          )}
        </div>
        <div className="auto-coach-head-actions">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => speech.speak(target)}
          >
            Escuchar
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => speech.speakSlowWords(target)}
          >
            Por palabras
          </button>
          <button
            type="button"
            className="auto-coach-toggle"
            onClick={onToggleEnabled}
            title="Activar o pausar la revisión automática en cada error"
          >
            {enabled ? 'Auto ON' : 'Auto OFF'}
          </button>
          <button
            type="button"
            className="auto-coach-close"
            onClick={onDismiss}
            aria-label="Cerrar revisión"
          >
            ×
          </button>
        </div>
      </div>

      {status === 'loading' && (
        <p className="auto-coach-note muted">Analizando el error con IA local…</p>
      )}

      {status === 'offline' && (
        <p className="auto-coach-note muted">
          Ollama no respondió. Guardé el error en <strong>Mis errores</strong> sin inventar explicación.
        </p>
      )}

      {status === 'ready' && (
        <div className="auto-coach-body">
          {review.whyEs && <p className="auto-coach-why">{review.whyEs}</p>}
          {review.tipEs && <p className="auto-coach-tip">{review.tipEs}</p>}
          <div className="auto-coach-meta-row">
            {review.source === 'shadowing' && (
              <span className="auto-coach-honesty">
                Revisión sobre la transcripción del mic, no sobre audio crudo.
              </span>
            )}
            {review.model && <span className="mono auto-coach-model">{review.model}</span>}
          </div>
        </div>
      )}
    </aside>
  )
}
