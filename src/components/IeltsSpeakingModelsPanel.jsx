import { useEffect, useState } from 'react'
import { loadIeltsGuides } from '../content.js'
import { useMic } from '../useMic.js'

export default function IeltsSpeakingModelsPanel({
  speech,
  onSaveSrs,
  onAddToMatrix,
  onSpeakingEvent,
}) {
  const [guides, setGuides] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [answer, setAnswer] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [creditedIds, setCreditedIds] = useState(() => new Set())
  const mic = useMic({ lang: 'en-US' })

  useEffect(() => {
    let alive = true
    loadIeltsGuides()
      .then((d) => {
        if (!alive) return
        setGuides(d)
        setSelectedId(d?.speakingModels?.[0]?.id || null)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  if (!guides) {
    return (
      <div className="card panel-card">
        <p className="muted small">Cargando modelos IELTS Speaking Part 1 y Part 2…</p>
      </div>
    )
  }

  const list = guides.speakingModels || []
  const active = list.find((m) => m.id === selectedId) || list[0]

  const switchModel = (id) => {
    mic.stop()
    setSelectedId(id)
    setAnswer('')
    setRevealed(false)
  }

  return (
    <div className="ielts-matrices-layout">
      <div className="card panel-card ielts-matrix-picker">
        <span className="mono muted small">TEMAS PART 1 &amp; 2 ({list.length})</span>
        <ul className="topic-list ielts-list">
          {list.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className={`topic-btn ${active?.id === m.id ? 'topic-btn-active' : ''}`}
                onClick={() => switchModel(m.id)}
              >
                <span className="mono topic-id-tag">{m.part}</span>
                <span className="topic-btn-title">{m.title.replace(/^Part \d+ questions about /i, '')}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {active && (
        <div className="card panel-card exam-section">
          <div className="panel-head">
            <div>
              <span className="badge">{active.part}</span>
              <h3>{active.title}</h3>
            </div>
            {active.questions?.[0] && (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => speech.speak(active.questions[0])}
              >
                Escuchar pregunta
              </button>
            )}
          </div>

          {active.questions?.length > 0 && (
            <ul className="docs-list">
              {active.questions.map((q) => (
                <li key={q} className="small"><strong>{q}</strong></li>
              ))}
            </ul>
          )}

          <div className="actions-row">
            {mic.supported && (
              <button
                type="button"
                className={`btn btn-ghost btn-small ${mic.listening ? 'btn-mic-on' : ''}`}
                onClick={() =>
                  mic.listening
                    ? mic.stop()
                    : mic.start((chunk) => setAnswer((p) => `${p} ${chunk}`.trim()))
                }
              >
                {mic.listening ? '● Grabando… (detener)' : 'Responder con Mic'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => {
                const nextOpen = !revealed
                setRevealed(nextOpen)
                const wordCount = answer.trim().split(/\s+/).filter(Boolean).length
                if (nextOpen && active?.id && wordCount >= 3 && !creditedIds.has(active.id)) {
                  setCreditedIds((prev) => new Set(prev).add(active.id))
                  onSpeakingEvent?.('speaking:turn')
                }
              }}
            >
              {revealed ? 'Ocultar modelo' : 'Revelar respuesta modelo'}
            </button>
          </div>
          {mic.interim && <p className="muted small">Escuchado: «{mic.interim}»</p>}

          <textarea
            className="input wb-textarea"
            rows={4}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Intentá responder en voz alta antes de mirar el modelo…"
          />

          {revealed && (
            <div className="review-answer-box">
              <span className="mono muted small">RESPUESTA MODELO (IELTSFORFREE)</span>
              <pre className="mock-pre mock-doc-scroll">{active.modelText}</pre>

              {active.borrowChunks?.length > 0 && (
                <div className="exam-section">
                  <span className="mono muted small">FRASES PARA TOMAR PRESTADAS (LANGUAGE TO BORROW)</span>
                  {active.borrowChunks.map((chunk) => (
                    <div className="ielts-example-row" key={chunk}>
                      <span className="small">{chunk}</span>
                      <div className="actions-row">
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => onAddToMatrix?.({ en: chunk.slice(0, 80), es: active.title })}
                        >
                          + Matriz
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() =>
                            onSaveSrs?.(`speaking:${active.id}:${chunk.slice(0, 24)}`, 'speaking', {
                              level: 'B2',
                              prompt: active.questions?.[0] || active.title,
                              text: chunk,
                            })
                          }
                        >
                          + SRS
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
