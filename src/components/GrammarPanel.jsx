import { useCallback, useId, useMemo, useState } from 'react'
import { formatGrammarBody, parseExampleChips, splitTranslation } from '../grammarFormat.js'
import {
  buildKnownTokens,
  chipItem,
  collectRuleItems,
  exampleItemsFromRaw,
  glossaryItem,
  isItemKnown,
  loadGrammarMastery,
  pairItem,
  saveGrammarMastery,
  summarizeMastery,
} from '../grammarMastery.js'

function speakable(text) {
  return String(text || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function chipSpeechParts(chip) {
  if (chip.raw) return [speakable(chip.raw)]
  const left = speakable(chip.left)
  const rights = speakable(chip.right)
    .split(/\s*\/\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
  return [left, ...rights].filter(Boolean)
}

function MasteryButton({ item, mastery, onToggleMastery, knownTokens }) {
  if (!item || !onToggleMastery) return null
  const known = isItemKnown(item, mastery, knownTokens)
  const action = known ? 'Marcar como que todavía no la sé' : 'Marcar como que ya la sé'
  return (
    <button
      type="button"
      className={`grammar-mastery-btn${known ? ' is-known' : ''}`}
      aria-pressed={known}
      title={action}
      onClick={() => onToggleMastery(item.id, !known)}
    >
      {known ? '✓ La sé' : 'Repasar'}
    </button>
  )
}

function AudioButton({ onClick, label }) {
  if (!onClick) return null
  return (
    <button
      type="button"
      className="grammar-icon-btn"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true">▶</span>
    </button>
  )
}

function ExampleBlock({ raw, sectionId, mastery, onToggleMastery, knownTokens, speech }) {
  const { text: mainRaw, translation } = splitTranslation(raw)
  if (!mainRaw) return null
  const chips = parseExampleChips(mainRaw)
  const canSpeak = Boolean(speech?.supported && speech.speakSequence)
  if (!chips) {
    const item = exampleItemsFromRaw(sectionId, mainRaw)[0]
    return (
      <div className="grammar-example">
        <span className="grammar-example-tag">Ejemplos</span>
        <div className="grammar-example-line">
          <span>{mainRaw}</span>
          <div className="grammar-example-actions">
            {canSpeak && (
              <AudioButton
                label="Escuchar ejemplo"
                onClick={() => speech.speakSequence([speakable(mainRaw)])}
              />
            )}
            <MasteryButton
              item={item}
              mastery={mastery}
              onToggleMastery={onToggleMastery}
              knownTokens={knownTokens}
            />
          </div>
        </div>
        {translation && <p className="grammar-translation">{translation}</p>}
      </div>
    )
  }
  return (
    <div className="grammar-example">
      <span className="grammar-example-tag">Ejemplos</span>
      <div className="grammar-ex-chips">
        {chips.map((c, i) => {
          const item = chipItem(sectionId, c)
          return (
            <span className="grammar-ex-item" key={`${item.id}-${i}`}>
              <span className="grammar-ex-chip">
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
              {canSpeak && (
                <AudioButton
                  label={c.raw ? 'Escuchar ejemplo' : 'Escuchar singular y plural'}
                  onClick={() => speech.speakSequence(chipSpeechParts(c))}
                />
              )}
              <MasteryButton
                item={item}
                mastery={mastery}
                onToggleMastery={onToggleMastery}
                knownTokens={knownTokens}
              />
            </span>
          )
        })}
      </div>
      {translation && <p className="grammar-translation">{translation}</p>}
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

function PairGrid({ items, sectionId, mastery, onToggleMastery, knownTokens, speech }) {
  const canSpeak = Boolean(speech?.supported && speech.speakSequence)
  return (
    <div className="grammar-pair-grid">
      {items.map((p, idx) => {
        const item = pairItem(sectionId, p)
        const noteParts = splitTranslation(p.examples || '')
        const note = noteParts.translation || noteParts.text
        return (
          <div className="grammar-pair-row" key={`${item.id}-${idx}`}>
            <div className="grammar-pair-main">
              <strong className="grammar-pair-left">{p.key}</strong>
              <span className="grammar-arrow" aria-hidden="true">→</span>
              <span className="grammar-pair-right">{p.text}</span>
            </div>
            <div className="grammar-pair-actions">
              {canSpeak && (
                <AudioButton
                  label="Escuchar par"
                  onClick={() => speech.speakSequence([speakable(p.key), speakable(p.text)])}
                />
              )}
              <MasteryButton
                item={item}
                mastery={mastery}
                onToggleMastery={onToggleMastery}
                knownTokens={knownTokens}
              />
            </div>
            {note && <span className="grammar-pair-note">{note}</span>}
          </div>
        )
      })}
    </div>
  )
}

function GlossaryRow({ glossary, sectionId, mastery, onToggleMastery, knownTokens, speech }) {
  const item = glossaryItem(sectionId, glossary)
  const exampleParts = splitTranslation(glossary.examples || '')
  const canSpeak = Boolean(speech?.supported && speech.speak)
  return (
    <div className="grammar-glossary-item">
      <div className="grammar-glossary-head">
        <div className="grammar-glossary-main">
          <strong className="grammar-glossary-term">{glossary.key}</strong>
          <span className="grammar-arrow" aria-hidden="true">→</span>
          <span className="grammar-glossary-def">{glossary.text}</span>
        </div>
        <div className="grammar-glossary-actions">
          {canSpeak && (
            <AudioButton
              label="Escuchar término"
              onClick={() => speech.speak(speakable(glossary.key))}
            />
          )}
          <MasteryButton
            item={item}
            mastery={mastery}
            onToggleMastery={onToggleMastery}
            knownTokens={knownTokens}
          />
        </div>
      </div>
      {exampleParts.text && (
        <div className="grammar-glossary-ex-row">
          <p className="grammar-glossary-ex">{exampleParts.text}</p>
          {canSpeak && (
            <AudioButton
              label="Escuchar ejemplo"
              onClick={() => speech.speak(speakable(exampleParts.text))}
            />
          )}
        </div>
      )}
      {exampleParts.translation && (
        <p className="grammar-translation">{exampleParts.translation}</p>
      )}
    </div>
  )
}

function GrammarSectionCard({
  sec,
  defaultOpen = true,
  mastery,
  onToggleMastery,
  knownTokens,
  speech,
}) {
  const sectionId = useId()
  const [open, setOpen] = useState(defaultOpen)
  const [showRaw, setShowRaw] = useState(false)
  const blocks = useMemo(() => formatGrammarBody(sec.body), [sec.body])
  const groups = useMemo(() => groupBlocksForRender(blocks), [blocks])
  const topRules = useMemo(
    () => groups.filter((g) => g.type === 'rule-group').map((g) => g.rule),
    [groups],
  )
  const ruleStats = useMemo(() => {
    const out = new Map()
    for (const group of groups) {
      if (group.type !== 'rule-group') continue
      const items = collectRuleItems(sec.id, group.rule, group.children)
      out.set(group.rule.num, summarizeMastery(items, mastery, knownTokens))
    }
    return out
  }, [groups, sec.id, mastery, knownTokens])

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

  const shared = {
    sectionId: sec.id,
    mastery,
    onToggleMastery,
    knownTokens,
    speech,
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
              {topRules.map((r) => {
                const stats = ruleStats.get(r.num)
                const title = stats?.total
                  ? `Regla ${r.num}: ${stats.known}/${stats.total} sabidas`
                  : `Ir a la regla ${r.num}`
                return (
                  <button
                    key={r.num}
                    type="button"
                    className={`grammar-jump-pill${stats?.mastered ? ' is-mastered' : ''}`}
                    title={title}
                    onClick={() => jumpToRule(r.num)}
                  >
                    {r.num}
                  </button>
                )
              })}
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
                const stats = ruleStats.get(rule.num)
                return (
                  <section
                    key={idx}
                    id={`${sectionId}-r-${rule.num}`}
                    className={`grammar-rule-group ${children.length ? 'grammar-rule-has-children' : ''}`}
                  >
                    <div className="grammar-rule">
                      <span className="grammar-rule-num">{rule.num}</span>
                      <div className="grammar-rule-content">
                        <div className="grammar-rule-top">
                          <p className="grammar-rule-text">{rule.text}</p>
                          {stats?.total > 0 && (
                            <span
                              className={`grammar-rule-mastery${stats.mastered ? ' is-mastered' : ''}`}
                              title={`${stats.known} de ${stats.total} ejemplos dominados`}
                            >
                              {stats.mastered ? '✓ Sabida' : `${stats.known}/${stats.total}`}
                            </span>
                          )}
                        </div>
                        <ExampleBlock raw={rule.examples} {...shared} />
                        {rule.notes?.map((n, ni) => (
                          <div className="grammar-note" key={ni}>
                            <p>{n.body}</p>
                            <ExampleBlock raw={n.examples} {...shared} />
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
                              <ExampleBlock raw={sr.examples} {...shared} />
                              {sr.notes?.map((n, ni) => (
                                <div className="grammar-note" key={ni}>
                                  <p>{n.body}</p>
                                  <ExampleBlock raw={n.examples} {...shared} />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {subPairs.length > 0 && (
                      <div className="grammar-subrules">
                        <PairGrid items={subPairs} {...shared} />
                      </div>
                    )}
                  </section>
                )
              }

              if (item.type === 'glossary-group') {
                return (
                  <div className="grammar-glossary-list" key={idx}>
                    {item.items.map((g, gi) => (
                      <GlossaryRow
                        key={`${g.key}-${gi}`}
                        glossary={g}
                        {...shared}
                      />
                    ))}
                  </div>
                )
              }

              if (item.type === 'pair-group') {
                return <PairGrid key={idx} items={item.items} {...shared} />
              }

              if (item.type === 'note') {
                return (
                  <div className="grammar-note grammar-note-standalone" key={idx}>
                    <p>{item.text}</p>
                    <ExampleBlock raw={item.examples} {...shared} />
                  </div>
                )
              }

              return (
                <div className="grammar-para-wrap" key={idx}>
                  <p className="grammar-para">{item.text}</p>
                  <ExampleBlock raw={item.examples} {...shared} />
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
  srs,
  speech,
  onGoWorkbook,
  onOpenPreset,
}) {
  const [mastery, setMastery] = useState(loadGrammarMastery)
  const knownTokens = useMemo(() => buildKnownTokens(srs), [srs])
  const handleToggleMastery = useCallback((id, nextKnown) => {
    setMastery((prev) => {
      const next = { ...prev, [id]: nextKnown }
      saveGrammarMastery(next)
      return next
    })
  }, [])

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
        return (
          <GrammarSectionCard
            key={gid}
            sec={sec}
            defaultOpen={idx === 0}
            mastery={mastery}
            onToggleMastery={handleToggleMastery}
            knownTokens={knownTokens}
            speech={speech}
          />
        )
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
