import { useEffect, useState } from 'react'
import { loadErrorLog, removeErrorById } from '../ollama.js'

function errorSrsKey(betterText) {
  const norm = String(betterText || '').trim().toLowerCase().replace(/\s+/g, ' ')
  let hash = 0
  for (let i = 0; i < norm.length; i += 1) hash = (hash * 31 + norm.charCodeAt(i)) >>> 0
  return `speaking:err:${hash}`
}

export default function ErrorInboxCard({
  activeLevel = 'A1',
  srs = {},
  speech,
  onEnrollSrs,
  onAddToMatrix,
}) {
  const [errorLog, setErrorLog] = useState(loadErrorLog)

  useEffect(() => {
    const onUpdated = (ev) => {
      if (Array.isArray(ev?.detail)) setErrorLog(ev.detail)
      else setErrorLog(loadErrorLog())
    }
    window.addEventListener('janulus:errors-updated', onUpdated)
    return () => window.removeEventListener('janulus:errors-updated', onUpdated)
  }, [])

  return (
    <div className="card panel-card glass-surface">
      <div className="panel-head">
        <div>
          <h3>Mis errores recientes</h3>
          <p className="muted small">
            Bandeja unificada de Práctica, Dictado, Shadowing, Workbook, Cola SRS, Roleplay y Retelling.
          </p>
        </div>
        <span className="badge">{errorLog.length}</span>
      </div>
      {errorLog.length === 0 ? (
        <p className="muted small">
          Todavía no hay errores guardados. Cuando falles un intento en cualquier sección, aparece acá para escucharlo, mandarlo al SRS o marcarlo resuelto.
        </p>
      ) : (
        <div className="feedback-errors">
          {errorLog.map((err) => {
            const betterText = String(err.better || '').trim()
            const key = errorSrsKey(betterText)
            const inSrs = Boolean(srs?.[key])
            return (
              <div className="error-item" key={err.id}>
                <div className="panel-head">
                  <span className="kind-chip kind-wb">{err.source}</span>
                  <span className="muted mono small">{err.level}</span>
                </div>
                {err.heard && <p className="error-heard">Tu intento: {err.heard}</p>}
                {betterText && <p className="error-better">Objetivo: {betterText}</p>}
                {err.whyEs && <p className="muted small">{err.whyEs}</p>}
                <div className="actions-row" style={{ marginTop: 8 }}>
                  {betterText && speech?.speak && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => speech.speak(betterText)}
                    >
                      Escuchar
                    </button>
                  )}
                  {betterText && onEnrollSrs && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      disabled={inSrs}
                      onClick={() =>
                        onEnrollSrs(key, 'speaking', {
                          level: err.level || activeLevel,
                          prompt: err.heard || err.whyEs || 'Corregí este error',
                          better: betterText,
                          text: betterText,
                          whyEs: err.whyEs || '',
                        })
                      }
                    >
                      {inSrs ? 'En SRS' : '+ SRS'}
                    </button>
                  )}
                  {betterText && onAddToMatrix && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() =>
                        onAddToMatrix({
                          en: betterText.slice(0, 80),
                          es: err.heard || err.source || 'Error frecuente',
                        })
                      }
                    >
                      + Matriz
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => setErrorLog(removeErrorById(err.id))}
                  >
                    Resuelto
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
