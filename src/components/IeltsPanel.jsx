import { useEffect, useMemo, useState } from 'react'
import { loadIeltsGuides, loadIeltsVocab } from '../content.js'
import { diffDictation } from '../listening.js'
import { getStatus, vocabKey } from '../srs.js'

const SUBMODES = [
  { id: 'matrices', label: '75 Matrices' },
  { id: 'vocab-levels', label: '480 Palabras + Quiz' },
  { id: 'topics', label: '24 Temas IELTS' },
  { id: 'guides', label: 'Guías Band 5→9' },
  { id: 'grammar', label: 'Grammar Band 6+' },
  { id: 'speaking', label: 'Speaking' },
  { id: 'vocab', label: 'Collocations' },
]

export default function IeltsPanel({
  pack,
  srs,
  speech,
  onEnrollSrs,
  onAddToMatrix,
  onGradeItem,
}) {
  const [sub, setSub] = useState('matrices')
  const [selectedId, setSelectedId] = useState(() => pack?.matrices?.[0]?.id || 'jm-01')
  const [query, setQuery] = useState('')
  const [drillInputs, setDrillInputs] = useState({})
  const [drillResults, setDrillResults] = useState({})
  const [vocabData, setVocabData] = useState(null)
  const [guidesData, setGuidesData] = useState(null)
  const [vocabLevel, setVocabLevel] = useState('A1')
  const [quizAnswers, setQuizAnswers] = useState({})
  const [topicId, setTopicId] = useState(null)

  useEffect(() => {
    let alive = true
    if (sub === 'vocab-levels' || sub === 'topics') {
      loadIeltsVocab()
        .then((d) => {
          if (!alive) return
          setVocabData(d)
          if (!topicId && d?.topics?.[0]?.id) setTopicId(d.topics[0].id)
        })
        .catch(() => {})
    }
    if (sub === 'guides') {
      loadIeltsGuides()
        .then((d) => {
          if (alive) setGuidesData(d)
        })
        .catch(() => {})
    }
    return () => {
      alive = false
    }
  }, [sub, topicId])

  const filteredMatrices = useMemo(() => {
    const list = pack?.matrices || []
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.tense.toLowerCase().includes(q) ||
        String(m.number).includes(q),
    )
  }, [pack, query])

  const activeMatrix =
    (pack?.matrices || []).find((m) => m.id === selectedId) ||
    filteredMatrices[0] ||
    null

  if (!pack) {
    return (
      <div className="card panel-card">
        <p className="muted small">Cargando tus 75 matrices y el pack IELTS…</p>
      </div>
    )
  }

  const checkGrammarDrill = (item) => {
    const val = (drillInputs[item.id] || '').trim()
    if (!val || !item.modelEn) return
    const diff = diffDictation(val, item.modelEn)
    setDrillResults((prev) => ({ ...prev, [item.id]: diff }))
    onGradeItem?.(
      `wb:ielts-${item.id}:drill`,
      diff.exact || diff.accuracy >= 80 ? 'good' : 'again',
      {
        level: 'C1',
        topicId: 'IELTS',
        prompt: item.drillEs,
        answer: item.modelEn,
      },
      'wb',
    )
  }

  return (
    <div className="ielts-panel">
      <div className="study-topbar">
        <div className="filters" role="group" aria-label="Secciones IELTS">
          {SUBMODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`pill ${sub === m.id ? 'pill-active' : ''}`}
              onClick={() => setSub(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="badge">Excel real importado</span>
      </div>

      {sub === 'matrices' && (
        <div className="ielts-matrices-layout">
          <div className="card panel-card ielts-matrix-picker">
            <input
              type="search"
              className="input"
              placeholder="Buscar matriz (ej. to be, past, feel)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <ul className="topic-list ielts-list">
              {filteredMatrices.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className={`topic-btn ${activeMatrix?.id === m.id ? 'topic-btn-active' : ''}`}
                    onClick={() => setSelectedId(m.id)}
                  >
                    <span className="mono topic-id-tag">#{m.number}</span>
                    <span className="topic-btn-title">{m.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {activeMatrix && (
            <div className="card panel-card ielts-matrix-detail">
              <div className="panel-head">
                <div>
                  <span className="mono muted small">
                    {activeMatrix.block} · Tiempo: {activeMatrix.tense || 'mixto'}
                  </span>
                  <h3>Matriz {activeMatrix.number} — {activeMatrix.title}</h3>
                </div>
                <span className="badge">{activeMatrix.columns.length} cols</span>
              </div>

              <div className="ielts-cols-grid">
                {activeMatrix.headers.map((head, ci) => (
                  <div className="ielts-col-box" key={`${head}-${ci}`}>
                    <span className="mono ielts-col-head">{head}</span>
                    <ul>
                      {(activeMatrix.columns[ci] || []).map((val) => (
                        <li key={val}>{val}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {activeMatrix.examples?.length > 0 && (
                <div className="ielts-examples">
                  <span className="mono muted small">EJEMPLOS COMBINADOS (CON REVISIÓN DE ORDEN NATURAL)</span>
                  {activeMatrix.examples.slice(0, 5).map((ex) => (
                    <div className="ielts-example-row" key={ex.en}>
                      <div>
                        <p>{ex.en}</p>
                        {ex.note && <span className="muted small accent-gold">⚠ {ex.note}</span>}
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => speech.speak(ex.en)}
                      >
                        Escuchar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {sub === 'vocab-levels' && (
        <div className="wb-list">
          {!vocabData ? (
            <div className="card panel-card"><p className="muted small">Cargando 480 palabras A1→C2…</p></div>
          ) : (
            (() => {
              const lvObj = (vocabData.levels || []).find((l) => l.level === vocabLevel) || vocabData.levels?.[0]
              const words = lvObj?.words || []
              const quiz = lvObj?.quiz || []
              const correctCount = quiz.filter((q) => quizAnswers[q.id] === q.answer).length
              const answeredCount = quiz.filter((q) => quizAnswers[q.id] != null).length
              return (
                <>
                  <div className="study-topbar">
                    <div className="filters">
                      {(vocabData.levels || []).map((l) => (
                        <button
                          key={l.level}
                          type="button"
                          className={`pill ${vocabLevel === l.level ? 'pill-active' : ''}`}
                          onClick={() => setVocabLevel(l.level)}
                        >
                          {l.level} ({l.words.length})
                        </button>
                      ))}
                    </div>
                    <span className="badge">Quiz: {correctCount}/{quiz.length}</span>
                  </div>

                  <div className="vocab-grid">
                    {words.map((w) => {
                      const key = vocabKey(w.id)
                      const st = getStatus(srs, key)
                      return (
                        <div className="card vocab-card" key={w.id}>
                          <div className="vocab-card-head">
                            <div>
                              <span className="vocab-term">{w.term}</span>
                              <span className="muted small"> ({w.pos})</span>
                            </div>
                            <span className="badge">{w.level}</span>
                          </div>
                          <p className="small">{w.definition}</p>
                          <p className="vocab-example">{w.example}</p>
                          <div className="vocab-actions">
                            <button type="button" className="btn btn-ghost btn-small" onClick={() => speech.speak(w.example || w.term)}>
                              Escuchar
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-small"
                              onClick={() =>
                                onEnrollSrs?.(key, 'vocab', {
                                  level: w.level,
                                  term: `${w.term} — ${w.definition}`,
                                  exampleEn: w.example,
                                })
                              }
                              disabled={st !== 'new'}
                            >
                              {st === 'new' ? '+ Al SRS' : 'En SRS'}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {quiz.length > 0 && (
                    <div className="card panel-card exam-section">
                      <div className="panel-head">
                        <h3>Quiz de consolidación {vocabLevel} ({quiz.length} ítems)</h3>
                        <span className="badge">{answeredCount}/{quiz.length} resp.</span>
                      </div>
                      <div className="exam-q-list">
                        {quiz.map((q) => {
                          const picked = quizAnswers[q.id]
                          const isDone = picked != null
                          const ok = picked === q.answer
                          return (
                            <div className={`exam-q-card ${isDone ? (ok ? 'wb-ok' : 'wb-warn') : ''}`} key={q.id}>
                              <p className="exam-q-prompt"><strong>{q.num}.</strong> {q.prompt}</p>
                              <div className="exam-opts">
                                {q.options.map((opt, oi) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    className={`pill ${picked === oi ? 'pill-active' : ''}`}
                                    onClick={() => setQuizAnswers((p) => ({ ...p, [q.id]: oi }))}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                              {isDone && (
                                <p className="small muted">
                                  <strong className={ok ? 'accent-green' : 'accent-gold'}>
                                    {ok ? '¡Correcto!' : `Era: ${q.word}.`}
                                  </strong>{' '}
                                  {q.explanation}
                                </p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </>
              )
            })()
          )}
        </div>
      )}

      {sub === 'topics' && (
        !vocabData ? (
          <div className="card panel-card"><p className="muted small">Cargando 24 temas IELTS…</p></div>
        ) : (
          <div className="ielts-matrices-layout">
            <div className="card panel-card ielts-matrix-picker">
              <span className="mono muted small">24 TEMAS IELTS</span>
              <ul className="topic-list ielts-list">
                {(vocabData.topics || []).map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={`topic-btn ${topicId === t.id ? 'topic-btn-active' : ''}`}
                      onClick={() => setTopicId(t.id)}
                    >
                      <span className="topic-btn-title">{t.title}</span>
                      <span className="topic-prog-pill mono">{t.entries.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {(() => {
              const tObj = (vocabData.topics || []).find((t) => t.id === topicId) || vocabData.topics?.[0]
              if (!tObj) return null
              return (
                <div className="card panel-card exam-section">
                  <div className="panel-head">
                    <h3>{tObj.title}</h3>
                    <span className="badge">{tObj.entries.length} términos</span>
                  </div>
                  <div className="vocab-grid">
                    {tObj.entries.map((e) => {
                      const key = vocabKey(e.id)
                      const st = getStatus(srs, key)
                      return (
                        <div className="ielts-col-box" key={e.id}>
                          <strong>{e.term}</strong>
                          <p className="muted small">{e.definition}</p>
                          <div className="vocab-actions" style={{ marginTop: 6 }}>
                            <button type="button" className="btn btn-ghost btn-small" onClick={() => speech.speak(e.term)}>
                              Escuchar
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-small"
                              onClick={() =>
                                onEnrollSrs?.(key, 'vocab', {
                                  level: 'B2',
                                  term: `${e.term} — ${e.definition}`,
                                })
                              }
                              disabled={st !== 'new'}
                            >
                              {st === 'new' ? '+ Al SRS' : 'En SRS'}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
          </div>
        )
      )}

      {sub === 'guides' && (
        !guidesData ? (
          <div className="card panel-card"><p className="muted small">Cargando guías Reading &amp; Writing…</p></div>
        ) : (
          <div className="wb-list">
            {guidesData.writingComparison && (
              <div className="card panel-card exam-section">
                <h3>{guidesData.writingComparison.title}</h3>
                <div className="band-compare-grid">
                  <div className="band-box band-box-low">
                    <span className="badge">BAND 5 · ERRORES FRECUENTES</span>
                    <pre className="mock-pre mock-doc-scroll">{guidesData.writingComparison.band5 || guidesData.writingComparison.excerpt}</pre>
                  </div>
                  {guidesData.writingComparison.band9 && (
                    <div className="band-box band-box-high">
                      <span className="badge status-known">BAND 9 · ESTRUCTURA &amp; PRECISIÓN</span>
                      <pre className="mock-pre mock-doc-scroll">{guidesData.writingComparison.band9}</pre>
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="card panel-card exam-section">
              <h3>Tácticas de Reading ({guidesData.readingGuides?.length || 0} fichas)</h3>
              <div className="wb-list">
                {(guidesData.readingGuides || []).map((g) => (
                  <details className="guide-details" key={g.id}>
                    <summary><strong>{g.title}</strong> <span className="muted mono small">pág. {g.page}</span></summary>
                    <pre className="mock-pre">{g.text}</pre>
                  </details>
                ))}
              </div>
            </div>
            <div className="card panel-card exam-section">
              <h3>Tácticas de Writing ({guidesData.writingGuides?.length || 0} fichas)</h3>
              <div className="wb-list">
                {(guidesData.writingGuides || []).map((g) => (
                  <details className="guide-details" key={g.id}>
                    <summary><strong>{g.title}</strong> <span className="muted mono small">pág. {g.page}</span></summary>
                    <pre className="mock-pre">{g.text}</pre>
                  </details>
                ))}
              </div>
            </div>
          </div>
        )
      )}

      {sub === 'grammar' && (
        <div className="wb-list">
          {(pack.grammar || []).map((item) => {
            const res = drillResults[item.id]
            return (
              <div className="card wb-card" key={item.id}>
                <div className="panel-head">
                  <h3>{item.point}</h3>
                  <span className="badge">{item.pattern}</span>
                </div>
                <p className="muted small">
                  {item.why} · Error típico: <strong>{item.commonError}</strong>
                </p>
                <p className="small">
                  <strong>Drill ES → EN:</strong> {item.drillEs}
                </p>
                <div className="wb-input-row">
                  <input
                    type="text"
                    className="input wb-input"
                    value={drillInputs[item.id] || ''}
                    onChange={(e) => setDrillInputs((p) => ({ ...p, [item.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') checkGrammarDrill(item)
                    }}
                    placeholder="Traducí aplicando el patrón…"
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => checkGrammarDrill(item)}
                  >
                    Comprobar
                  </button>
                </div>
                {res && (
                  <div className={`diff-card ${res.exact ? 'react-hit' : ''}`}>
                    <span className={res.exact ? 'accent-green' : 'accent-gold'}>
                      {res.exact ? '¡Exacto!' : `Precisión: ${res.accuracy}%`}
                    </span>
                    <p className="diff-tokens">
                      {res.tokens.map((t, i) => (
                        <span key={`${t.word}-${i}`} className={`diff-tok diff-${t.status}`}>
                          {t.word}
                        </span>
                      ))}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {sub === 'speaking' && (
        <div className="wb-list">
          {(pack.speaking || []).map((item) => (
            <div className="card wb-card" key={item.id}>
              <div className="panel-head">
                <div className="review-meta-row">
                  <span className="badge">{item.part}</span>
                  <span className="mono muted small">{item.topic}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => speech.speak(item.question)}
                >
                  Escuchar pregunta
                </button>
              </div>
              <h3>{item.question}</h3>
              <div className="ielts-speak-grid">
                <div><span className="mono muted small">ANSWER</span><p>{item.answer}</p></div>
                <div><span className="mono muted small">REASON</span><p>{item.reason}</p></div>
                <div><span className="mono muted small">EXAMPLE</span><p>{item.example}</p></div>
              </div>
              {item.upgrade && (
                <div className="science-tip-box">
                  <strong>Upgrade Band 6+:</strong> {item.upgrade}
                </div>
              )}
              <div className="actions-row">
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => speech.speak(`${item.answer} ${item.reason} ${item.example}`)}
                >
                  Escuchar respuesta modelo
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  disabled={getStatus(srs, `speaking:${item.id}`) !== 'new'}
                  onClick={() =>
                    onEnrollSrs?.(
                      `speaking:${item.id}`,
                      'speaking',
                      {
                        level: 'B2',
                        prompt: item.question,
                        text: `${item.answer} ${item.reason}`,
                        whyEs: item.upgrade,
                      },
                    )
                  }
                >
                  {getStatus(srs, `speaking:${item.id}`) !== 'new' ? '✓ En SRS' : '+ Al SRS'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === 'vocab' && (
        <div className="vocab-grid">
          {(pack.vocab || []).map((entry) => {
            const key = vocabKey(`ielts-${entry.id}`)
            const st = getStatus(srs, key)
            return (
              <div className="card vocab-card" key={entry.id}>
                <div className="vocab-card-head">
                  <div>
                    <span className="vocab-term">{entry.term}</span>
                    <span className="vocab-es"> — {entry.es}</span>
                  </div>
                  <span className="badge">{entry.topic}</span>
                </div>
                <p className="muted small">
                  Collocation: <strong>{entry.collocation}</strong> · {entry.usage}
                </p>
                {entry.example && <p className="vocab-example">{entry.example}</p>}
                <div className="vocab-actions">
                  {entry.example && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => speech.speak(entry.example)}
                    >
                      Escuchar
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => onAddToMatrix?.({ en: entry.collocation, es: entry.es })}
                  >
                    + A la matriz
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() =>
                      onEnrollSrs?.(key, 'vocab', {
                        level: 'B2',
                        term: `${entry.collocation} — ${entry.es}`,
                        exampleEn: entry.example,
                      })
                    }
                    disabled={st !== 'new'}
                  >
                    {st === 'new' ? '+ Al SRS' : 'En SRS'}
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
