import { useState } from 'react'
import { formatGrammarBody } from '../grammarFormat.js'

function GrammarSectionCard({ sec }) {
  const [showRaw, setShowRaw] = useState(false)
  const blocks = formatGrammarBody(sec.body)
  const pageRange =
    sec.pages?.length > 1
      ? `págs. ${sec.pages[0]}–${sec.pages[sec.pages.length - 1]}`
      : `pág. ${sec.pages?.[0] ?? '?'}`

  return (
    <article className="card grammar-card">
      <div className="grammar-card-head">
        <h3>{sec.title}</h3>
        <span className="badge">{pageRange}</span>
      </div>

      <div className="grammar-flow">
        {blocks.map((block, idx) => {
          if (block.type === 'subheading') {
            return (
              <h4 className="grammar-subhead" key={idx}>
                {block.text}
              </h4>
            )
          }

          if (block.type === 'rule') {
            return (
              <div className="grammar-rule" key={idx}>
                <span className="grammar-rule-num">{block.num}</span>
                <div className="grammar-rule-content">
                  <p className="grammar-rule-text">{block.text}</p>
                  {block.examples && (
                    <div className="grammar-example">
                      <span className="grammar-example-tag">Ejemplos</span>
                      <span>{block.examples}</span>
                    </div>
                  )}
                  {block.notes?.map((n, ni) => (
                    <div className="grammar-note" key={ni}>
                      <p>{n.body}</p>
                      {n.examples && (
                        <div className="grammar-example">
                          <span className="grammar-example-tag">Ejemplos</span>
                          <span>{n.examples}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          }

          if (block.type === 'note') {
            return (
              <div className="grammar-note grammar-note-standalone" key={idx}>
                <p>{block.text}</p>
                {block.examples && (
                  <div className="grammar-example">
                    <span className="grammar-example-tag">Ejemplos</span>
                    <span>{block.examples}</span>
                  </div>
                )}
              </div>
            )
          }

          return (
            <div className="grammar-para-wrap" key={idx}>
              <p className="grammar-para">{block.text}</p>
              {block.examples && (
                <div className="grammar-example">
                  <span className="grammar-example-tag">Ejemplos</span>
                  <span>{block.examples}</span>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="wb-key-footer">
        <button type="button" className="link-btn" onClick={() => setShowRaw((v) => !v)}>
          {showRaw ? 'Ocultar texto original del PDF' : 'Ver texto original del PDF'}
        </button>
        {showRaw && <pre className="wb-raw-key">{sec.body}</pre>}
      </div>
    </article>
  )
}

export default function GrammarPanel({
  sections,
  allIds,
  topicId,
  wbProgress,
  presetId,
  onGoWorkbook,
  onOpenPreset,
}) {
  if (!allIds?.length) {
    return (
      <div className="card panel-card">
        <p className="muted small">No hay fichas de gramática vinculadas a este tema.</p>
        {onGoWorkbook && (
          <div className="actions-row" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-primary btn-small" onClick={onGoWorkbook}>
              Ir a los ejercicios del Workbook →
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="grammar-list">
      {allIds.map((gid) => {
        const sec = sections?.[gid]
        if (!sec) return null
        return <GrammarSectionCard key={gid} sec={sec} />
      })}

      {(onGoWorkbook || (presetId && onOpenPreset)) && (
        <div className="card grammar-next-card">
          <div>
            <strong>
              {wbProgress?.isComplete
                ? `¡Workbook de ${topicId} completo (${wbProgress.completed}/${wbProgress.total})!`
                : `Siguiente paso: practicar ${topicId || 'este tema'}`}
            </strong>
            <p className="muted small">
              {wbProgress?.total > 0
                ? `Llevás ${wbProgress.completed} de ${wbProgress.total} ítems resueltos (${wbProgress.pct}%).`
                : 'Aplicá lo que acabás de leer en ejercicios y en voz alta.'}
            </p>
          </div>
          <div className="actions-row">
            {onGoWorkbook && (
              <button type="button" className="btn btn-primary btn-small" onClick={onGoWorkbook}>
                {wbProgress?.isComplete ? 'Revisar Workbook →' : 'Ir al Workbook →'}
              </button>
            )}
            {presetId && onOpenPreset && (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => onOpenPreset(presetId)}>
                Practicar en Matriz
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
