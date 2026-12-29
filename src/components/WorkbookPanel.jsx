import { useState } from 'react'
import { checkAnswer } from '../data.js'
import { computeWorkbookProgress } from '../science.js'
import { getStatus, wbKey } from '../srs.js'

const WB_DRAFTS_KEY = 'janulus.wb_drafts.v1'

function loadDrafts() {
  try {
    const raw = localStorage.getItem(WB_DRAFTS_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveDrafts(drafts) {
  try {
    localStorage.setItem(WB_DRAFTS_KEY, JSON.stringify(drafts))
  } catch {
    /* ignore */
  }
}

export default function WorkbookPanel({
  topic,
  presetId,
  srs,
  speech,
  onGradeItem,
  onMistake,
  onOpenPreset,
  onGoGrammar,
}) {
  const [inputs, setInputs] = useState(loadDrafts)
  const [checked, setChecked] = useState({})
  const [showRaw, setShowRaw] = useState({})

  if (!topic) {
    return (
      <div className="card panel-card">
        <p className="muted small">Seleccioná un tema para ver sus ejercicios.</p>
      </div>
    )
  }

  const updateInput = (id, value) => {
    setInputs((prev) => {
      const next = { ...prev, [id]: value }
      saveDrafts(next)
      return next
    })
    if (checked[id]) {
      setChecked((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
    }
  }

  const handleCheck = (ex, item) => {
    const id = wbKey(ex.id, item.label)
    const result = checkAnswer(inputs[id] || '', item.answer)
    setChecked((prev) => ({ ...prev, [id]: result }))
    if (!result.empty && item.answer) {
      if (!result.match) {
        onMistake?.({
          expected: item.answer,
          heard: (inputs[id] || '').trim(),
          source: 'workbook',
          level: topic.level || '',
        })
      }
      onGradeItem(
        id,
        result.match ? 'good' : 'again',
        {
          level: topic.level,
          topicId: topic.id,
          exId: ex.id,
          instruction: ex.instruction || '',
          prompt: `${item.label}) ${item.prompt}`,
          answer: item.answer,
        },
        'wb',
      )
    }
  }

  const handleAcceptValid = (ex, item) => {
    const id = wbKey(ex.id, item.label)
    setChecked((prev) => ({ ...prev, [id]: { match: true, empty: false, overridden: true } }))
    onGradeItem(
      id,
      'good',
      {
        level: topic.level,
        topicId: topic.id,
        exId: ex.id,
        instruction: ex.instruction || '',
        prompt: `${item.label}) ${item.prompt}`,
        answer: item.answer,
      },
      'wb',
      { overrideFailure: true },
    )
  }

  const progress = computeWorkbookProgress(topic, srs)

  const handleMarkOpen = (ex) => {
    const id = wbKey(ex.id, 'open')
    onGradeItem(
      id,
      'good',
      {
        level: topic.level,
        topicId: topic.id,
        prompt: ex.instruction || `Ejercicio ${ex.number}`,
        answer: ex.answerRaw || 'Ejercicio abierto completado',
      },
      'wb',
    )
  }

  const toggleRaw = (exId) => {
    setShowRaw((prev) => ({ ...prev, [exId]: !prev[exId] }))
  }

  return (
    <div className="wb-list">
      <div className="card wb-progress-strip">
        <div className="wb-progress-head">
          <span className="small">
            <strong>{topic.id}</strong> · {progress.completed}/{progress.total} ítems hechos ({progress.pct}%)
            {progress.isComplete && <span className="wb-done-pill">✓ Completo</span>}
          </span>
          <div className="actions-row">
            {onGoGrammar && (
              <button type="button" className="btn btn-ghost btn-small" onClick={onGoGrammar}>
                ← Ver Gramática
              </button>
            )}
            {presetId && (
              <button type="button" className="btn btn-primary btn-small" onClick={() => onOpenPreset(presetId)}>
                Practicar en Matriz →
              </button>
            )}
          </div>
        </div>
        <div className="progress-track">
          <div
            className={`progress-fill ${progress.isComplete ? 'combo-fill-goal' : 'combo-fill-low'}`}
            style={{ width: `${progress.pct}%` }}
          />
        </div>
      </div>

      <div className="wb-header-bar">
        <p className="muted small">
          {topic.exercises.length} ejercicios en <strong>{topic.id}</strong> (tus borradores se guardan solos). Si dudás de una corrección, abrí «Ver clave original».
        </p>
      </div>

      {topic.exercises.map((ex) => {
        const rawVisible = Boolean(showRaw[ex.id])
        return (
          <article className="card wb-card" key={ex.id}>
            <div className="panel-head">
              <h3>
                Ejercicio {ex.number}
                {ex.duplicateNumber && <span className="muted small"> (num. duplicada en PDF)</span>}
              </h3>
              <div className="wb-badges">
                {ex.open && <span className="badge">abierto / modelo</span>}
                {!ex.hasKey && <span className="badge">sin clave en PDF</span>}
              </div>
            </div>

            {ex.instruction && <p className="wb-instruction">{ex.instruction}</p>}

            {ex.items?.length > 0 ? (
              <div className="wb-items">
                {ex.items.map((item) => {
                  const id = wbKey(ex.id, item.label)
                  const st = checked[id]
                  const srsStatus = getStatus(srs, id)
                  return (
                    <div
                      className={`wb-item ${st ? (st.match ? 'wb-ok' : 'wb-warn') : ''}`}
                      key={id}
                    >
                      <p className="wb-prompt">
                        <span className="mono wb-label">{item.label})</span> {item.prompt}
                      </p>
                      <div className="wb-input-row">
                        <input
                          type="text"
                          className="input wb-input"
                          placeholder={ex.open ? 'Escribí tu propuesta…' : 'Escribí tu respuesta…'}
                          value={inputs[id] || ''}
                          onChange={(e) => updateInput(id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && item.answer) handleCheck(ex, item)
                          }}
                          aria-label={`Ejercicio ${ex.number} ítem ${item.label}`}
                        />
                        {item.answer ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => handleCheck(ex, item)}
                          >
                            Comprobar
                          </button>
                        ) : srsStatus === 'new' ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => onGradeItem(id, 'good', {
                              topicId: topic.id,
                              exId: ex.id,
                              instruction: ex.instruction || '',
                              prompt: item.prompt,
                              answer: 'Respuesta abierta',
                            }, 'wb')}
                          >
                            Marcar como hecho
                          </button>
                        ) : null}
                        {srsStatus !== 'new' && (
                          <span className={`status-chip status-${srsStatus}`}>
                            {srsStatus === 'known' ? 'La sé' : 'Repasar'}
                          </span>
                        )}
                      </div>
                      {st && item.answer && (
                        <div className="wb-feedback-row">
                          <p className="wb-feedback">
                            {st.match ? (
                              <span className="accent-green">
                                {st.overridden ? 'Marcada como válida.' : 'Coincide con la clave.'}
                              </span>
                            ) : (
                              <span className="accent-gold">
                                {ex.open ? 'Respuesta modelo: ' : 'Clave: '}
                                <strong>{item.answer}</strong>
                              </span>
                            )}
                          </p>
                          <div className="wb-feedback-actions">
                            {speech && (
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => speech.speak(item.answer)}
                              >
                                Escuchar
                              </button>
                            )}
                            {!st.match && (
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => handleAcceptValid(ex, item)}
                              >
                                Era válida igual
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="wb-open-box">
                {ex.bodyText && <pre className="wb-bodytext">{ex.bodyText}</pre>}
                <textarea
                  className="input wb-textarea"
                  rows={3}
                  placeholder="Escribí tu respuesta o borrador…"
                  value={inputs[wbKey(ex.id, 'open')] || ''}
                  onChange={(e) => updateInput(wbKey(ex.id, 'open'), e.target.value)}
                />
                <div className="wb-open-actions">
                  {getStatus(srs, wbKey(ex.id, 'open')) !== 'new' ? (
                    <span className="status-chip status-known">✓ Completado</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => handleMarkOpen(ex)}
                    >
                      Marcar como hecho
                    </button>
                  )}
                </div>
              </div>
            )}

            {ex.hasKey && ex.answerRaw && (
              <div className="wb-key-footer">
                <button type="button" className="link-btn" onClick={() => toggleRaw(ex.id)}>
                  {rawVisible ? 'Ocultar clave original' : 'Ver clave original'}
                </button>
                {rawVisible && <pre className="wb-raw-key">{ex.answerRaw}</pre>}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
