import { useId, useMemo, useState } from 'react'
import { formatGrammarBody, parseExampleChips } from '../grammarFormat.js'

function ExampleBlock({ raw }) {
  const chips = parseExampleChips(raw)
  if (!raw) return null
  if (!chips) {
    return (
      <div className="grammar-example">
        <span className="grammar-example-tag">Ejemplos</span>
        <span>{raw}</span>
      </div>
    )
  }
  return (
    <div className="grammar-example">
      <span className="grammar-example-tag">Ejemplos</span>
      <div className="grammar-ex-chips">
        {chips.map((c, i) => (
          <span className="grammar-ex-chip" key={i}>
            {c.raw ? (
              c.raw
            ) : (
              <>
                <strong>{c.left}</strong>
                <span className="grammar-arrow" aria-hidden="true">→</span>
                <span>{c.right}</span>
              </>
            )}
          </span>
        ))}
      </div>
    </div>
  )
}

function groupBlocksForRender(blocks) {
  const groups = []
  let i = 0
  while (i < blocks.length) {
    const b = blocks[i]
    if (b.type === 'rule' && (b.depth || 0) === 0) {
      const children = []
      let j = i + 1
      while (j < blocks.length) {
        const next = blocks[j]
        if (next.type === 'rule' && (next.depth || 0) > 0) {
          children.push(next)
          j += 1
        } else if (next.type === 'pair') {
          children.push(next)
          j += 1
        } else {
          break
        }
      }
      groups.push({ type: 'rule-group', rule: b, children })
      i = j
      continue
    }
    if (b.type === 'glossary') {
      const items = []
      let j = i
      while (j < blocks.length && blocks[j].type === 'glossary') {
        items.push(blocks[j])
        j += 1
      }
      groups.push({ type: 'glossary-group', items })
      i = j
      continue
    }
    if (b.type === 'pair') {
      const items = []
      let j = i
      while (j < blocks.length && blocks[j].type === 'pair') {
        items.push(blocks[j])
        j += 1
      }
      groups.push({ type: 'pair-group', items })
      i = j
      continue
    }
    groups.push(b)
    i += 1
  }
  return groups
}

function PairGrid({ items }) {
  return (
    <div className="grammar-pair-grid">
      {items.map((p, idx) => (
        <div className="grammar-pair-row" key={`${p.key}-${idx}`}>
          <strong className="grammar-pair-left">{p.key}</strong>
          <span className="grammar-arrow" aria-hidden="true">→</span>
          <span className="grammar-pair-right">{p.text}</span>
          {p.examples && <span className="grammar-pair-note">{p.examples}</span>}
        </div>
      ))}
    </div>
  )
}

function GrammarSectionCard({ sec, defaultOpen = true }) {
  const sectionId = useId()
  const [open, setOpen] = useState(defaultOpen)
  const [showRaw, setShowRaw] = useState(false)
  const blocks = useMemo(() => formatGrammarBody(sec.body), [sec.body])
  const groups = useMemo(() => groupBlocksForRender(blocks), [blocks])
  const topRules = useMemo(
    () => groups.filter((g) => g.type === 'rule-group').map((g) => g.rule),
    [groups],
  )

  const pageRange =
    sec.pages?.length > 1
      ? `págs. ${sec.pages[0]}–${sec.pages[sec.pages.length - 1]}`
      : `pág. ${sec.pages?.[0] ?? '?'}`

  const metaCount =
    topRules.length > 0
      ? `${topRules.length} regla${topRules.length === 1 ? '' : 's'}`
      : `${blocks.filter((b) => b.type === 'glossary' || b.type === 'pair').length || blocks.length} bloq.`

  const jumpToRule = (num) => {
    const el = document.getElementById(`${sectionId}-r-${num}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <article className="card grammar-card">
      <button
        type="button"
        className="grammar-card-head grammar-card-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <div className="grammar-card-head-left">
          <h3>{sec.title}</h3>
          <span className="muted mono small">{metaCount}</span>
        </div>
        <div className="grammar-card-head-right">
          <span className="badge">{pageRange}</span>
          <span className="grammar-chevron" aria-hidden="true">
            {open ? '−' : '+'}
          </span>
        </div>
      </button>

      {open && (
        <>
          {topRules.length >= 4 && (
            <div className="grammar-jump-row" aria-label="Índice de reglas">
              <span className="grammar-jump-lbl">Ir a:</span>
              {topRules.map((r) => (
                <button
                  key={r.num}
                  type="button"
                  className="grammar-jump-pill"
                  onClick={() => jumpToRule(r.num)}
                >
                  {r.num}
                </button>
              ))}
            </div>
          )}

          <div className="grammar-flow">
            {groups.map((item, idx) => {
              if (item.type === 'subheading') {
                return (
                  <h4 className="grammar-subhead" key={idx}>
                    {item.text}
                  </h4>
                )
              }

              if (item.type === 'rule-group') {
                const { rule, children } = item
                const subRules = children.filter((c) => c.type === 'rule')
                const subPairs = children.filter((c) => c.type === 'pair')
                return (
                  <section
                    key={idx}
                    id={`${sectionId}-r-${rule.num}`}
                    className={`grammar-rule-group ${children.length ? 'grammar-rule-has-children' : ''}`}
                  >
                    <div className="grammar-rule">
                      <span className="grammar-rule-num">{rule.num}</span>
                      <div className="grammar-rule-content">
                        <p className="grammar-rule-text">{rule.text}</p>
                        <ExampleBlock raw={rule.examples} />
                        {rule.notes?.map((n, ni) => (
                          <div className="grammar-note" key={ni}>
                            <p>{n.body}</p>
                            <ExampleBlock raw={n.examples} />
                          </div>
                        ))}
                      </div>
                    </div>

                    {subRules.length > 0 && (
                      <div className="grammar-subrules">
                        {subRules.map((sr, si) => (
                          <div className="grammar-subrule" key={`${sr.num}-${si}`}>
                            <span className="grammar-subrule-num">{sr.num}</span>
                            <div className="grammar-rule-content">
                              <p className="grammar-rule-text">{sr.text}</p>
                              <ExampleBlock raw={sr.examples} />
                              {sr.notes?.map((n, ni) => (
                                <div className="grammar-note" key={ni}>
                                  <p>{n.body}</p>
                                  <ExampleBlock raw={n.examples} />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {subPairs.length > 0 && (
                      <div className="grammar-subrules">
                        <PairGrid items={subPairs} />
                      </div>
                    )}
                  </section>
                )
              }

              if (item.type === 'glossary-group') {
                return (
                  <div className="grammar-glossary-list" key={idx}>
                    {item.items.map((g, gi) => (
                      <div className="grammar-glossary-item" key={`${g.key}-${gi}`}>
                        <div className="grammar-glossary-head">
                          <strong className="grammar-glossary-term">{g.key}</strong>
                          <span className="grammar-arrow" aria-hidden="true">→</span>
                          <span className="grammar-glossary-def">{g.text}</span>
                        </div>
                        {g.examples && <p className="grammar-glossary-ex">{g.examples}</p>}
                      </div>
                    ))}
                  </div>
                )
              }

              if (item.type === 'pair-group') {
                return <PairGrid key={idx} items={item.items} />
              }

              if (item.type === 'note') {
                return (
                  <div className="grammar-note grammar-note-standalone" key={idx}>
                    <p>{item.text}</p>
                    <ExampleBlock raw={item.examples} />
                  </div>
                )
              }

              return (
                <div className="grammar-para-wrap" key={idx}>
                  <p className="grammar-para">{item.text}</p>
                  <ExampleBlock raw={item.examples} />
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
        </>
      )}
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
      {allIds.map((gid, idx) => {
        const sec = sections?.[gid]
        if (!sec) return null
        return <GrammarSectionCard key={gid} sec={sec} defaultOpen={idx === 0} />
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
