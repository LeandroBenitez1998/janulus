import { useEffect, useMemo, useRef, useState } from 'react'
import { shuffle } from '../data.js'
import { getComboMultiplier, getTodayBucket } from '../gamification.js'
import { MATRIX_PRESETS } from '../presets.js'
import {
  buildClozePrompt,
  checkClozeAttempt,
  detectL1Trap,
  getRecallVerdict,
} from '../science.js'
import {
  formatInterval,
  getStatus,
  isDue,
  isLeech,
  phraseKey,
  previewIntervals,
  suggestGrade,
} from '../srs.js'
import { useMic } from '../useMic.js'
import { playAdvance, playErase, playFelt, playFill, playNotch, playShake } from '../sound.js'
import NumberTicker from './NumberTicker.jsx'
import SpotlightCard from './SpotlightCard.jsx'

const STUDY_MODES = [
  { id: 'recall', label: 'ES → EN (Activo)' },
  { id: 'cloze', label: 'Hueco (Gramática)' },
  { id: 'read', label: 'Leer / Shadowing' },
]

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'due', label: 'Vencidas (SRS)' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'known', label: 'Aprendidas' },
]

const POLARITIES = [
  { id: 'aff', label: '+ Afirmativa' },
  { id: 'neg', label: '− Negativa' },
  { id: 'q', label: '? Pregunta' },
]

const STATUS_LABEL = {
  new: 'Nueva',
  learning: 'En repaso',
  known: 'Aprendida',
}

const GROUPS = [
  { id: 'known', title: 'Aprendidas', className: 'group-known' },
  { id: 'learning', title: 'En repaso', className: 'group-learning' },
  { id: 'new', title: 'Sin practicar', className: 'group-new' },
]

export default function PracticeView({
  phrases,
  matrix,
  srs,
  game,
  dueTotalGlobal = 0,
  onOpenReviewQueue,
  onSelectPreset,
  onTogglePolarity,
  onGradePhrase,
  onOpenStudy,
  onModeChange,
  onMistake,
  onOpenMatrix,
  speech,
}) {
  const [studyMode, setStudyMode] = useState('recall')
  const [filter, setFilter] = useState('all')
  const [showEs, setShowEs] = useState(true)
  const [cursor, setCursor] = useState(0)
  const [seed, setSeed] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [reaction, setReaction] = useState(null)
  const [revealed, setRevealed] = useState(false)
  const [typed, setTyped] = useState('')
  const [verdict, setVerdict] = useState(null)
  const inputRef = useRef(null)
  const mic = useMic({ lang: 'en-US' })

  const shuffled = useMemo(() => shuffle(phrases, seed), [phrases, seed])

  const pool = useMemo(() => {
    return shuffled.filter((p) => {
      const key = phraseKey(p.text)
      const entry = srs[key]
      const st = entry?.status || 'new'
      if (filter === 'due') return isDue(entry, now)
      if (filter === 'pending') return st !== 'known'
      if (filter === 'known') return st === 'known'
      return true
    })
  }, [shuffled, filter, srs, now])

  const current = pool.length ? pool[Math.min(cursor, pool.length - 1)] : null
  const currentText = current?.text || ''
  const cursorIndex = current ? Math.min(cursor, pool.length - 1) : 0
  const stopSpeech = speech.stop

  const cloze = useMemo(() => (current ? buildClozePrompt(current) : null), [current])
  const l1Trap = useMemo(() => (currentText ? detectL1Trap(currentText) : null), [currentText])

  const isHiddenMode = studyMode === 'recall' || studyMode === 'cloze'
  const answerVisible = studyMode === 'read' || revealed

  useEffect(() => {
    onModeChange?.(studyMode)
  }, [studyMode, onModeChange])

  useEffect(() => {
    stopSpeech()
  }, [currentText, stopSpeech])

  const resetCardState = () => {
    mic.stop()
    setRevealed(false)
    setTyped('')
    setVerdict(null)
    window.setTimeout(() => {
      if (studyMode !== 'read') inputRef.current?.focus()
    }, 0)
  }

  const toggleMic = () => {
    if (mic.listening) {
      mic.stop()
    } else {
      mic.start((chunk) => setTyped((prev) => `${prev} ${chunk}`.trim()))
    }
  }

  const goNext = () => {
    if (pool.length < 2) return
    playAdvance()
    setCursor((cursorIndex + 1) % pool.length)
    resetCardState()
  }

  const goRandomOrder = () => {
    playFelt()
    setSeed((s) => s + 1)
    setCursor(0)
    resetCardState()
  }

  const chooseFilter = (id) => {
    playNotch()
    setNow(Date.now())
    setFilter(id)
    setCursor(0)
    resetCardState()
  }

  const chooseStudyMode = (mode) => {
    playNotch()
    setStudyMode(mode)
    resetCardState()
  }

  const handleCheckOrReveal = () => {
    if (!current) return
    mic.stop()
    if (typed.trim()) {
      const check =
        studyMode === 'cloze' && cloze
          ? checkClozeAttempt(typed, cloze)
          : getRecallVerdict(typed, current.text)
      setVerdict(check)
      setReaction(null)
      if (check.exact || check.accuracy >= 80) playFill()
      else playShake()
      requestAnimationFrame(() =>
        setReaction({ kind: check.exact || check.accuracy >= 80 ? 'hit' : 'miss' }),
      )
      if (!check.exact) {
        onMistake?.({
          expected: studyMode === 'cloze' && cloze?.answer ? cloze.answer : current.text,
          heard: typed.trim(),
          source: 'practica',
          level: current.level || '',
        })
      }
    } else {
      playFill()
    }
    setRevealed(true)
    if (currentText) speech.speak(currentText)
  }

  const grade = (level) => {
    if (!current) return
    const stays =
      filter === 'all' ||
      (filter === 'known' ? level !== 'again' : filter === 'pending' ? level === 'again' : false)
    setNow(Date.now())
    const nextKind = level === 'again' ? 'miss' : 'hit'
    setReaction(null)
    requestAnimationFrame(() => setReaction({ kind: nextKind }))
    onGradePhrase(current, level)
    resetCardState()
    if (stays && pool.length > 1) {
      setCursor((cursorIndex + 1) % pool.length)
    }
  }

  useEffect(() => {
    const onKey = (ev) => {
      const el = ev.target
      const tag = el?.tagName
      const inInput =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable
      if (inInput) return
      if (ev.code === 'Space') {
        ev.preventDefault()
        if (currentText) speech.speak(currentText)
      } else if (ev.key === 'Enter' && isHiddenMode && !answerVisible) {
        ev.preventDefault()
        handleCheckOrReveal()
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault()
        goNext()
      } else if (answerVisible && ev.key === '1') {
        grade('again')
      } else if (answerVisible && ev.key === '2') {
        grade('good')
      } else if (answerVisible && ev.key === '3') {
        grade('easy')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const total = phrases.length
  const phraseGroups = useMemo(
    () =>
      GROUPS.map((g) => ({
        ...g,
        items: phrases.filter((p) => getStatus(srs, phraseKey(p.text)) === g.id),
      })),
    [phrases, srs],
  )
  const known = phraseGroups[0].items.length
  const learning = phraseGroups[1].items.length
  const dueCount = phrases.filter((p) => isDue(srs[phraseKey(p.text)])).length
  const pct = total ? Math.round((known / total) * 100) : 0

  const currentEntry = current ? srs[phraseKey(current.text)] : null
  const status = currentEntry?.status || 'new'
  const intervals = useMemo(() => previewIntervals(currentEntry), [currentEntry])
  const leech = isLeech(currentEntry)
  const combo = game?.combo || 0
  const mult = getComboMultiplier(combo)
  const nextMilestone = combo < 5 ? 5 : combo < 10 ? 10 : Math.ceil((combo + 1) / 5) * 5
  const comboFill = combo < 5 ? (combo / 5) * 100 : combo < 10 ? ((combo - 5) / 5) * 100 : 100
  const { bucket: todayBucket } = getTodayBucket(game)
  const dailyGoalXp = Number(game?.dailyGoalXp || 100)
  const dailyPct = Math.min(100, Math.round(((todayBucket.xp || 0) / Math.max(1, dailyGoalXp)) * 100))

  const polarityLabel =
    current?.polarity === 'neg'
      ? '− NEGATIVA'
      : current?.polarity === 'q'
        ? '? PREGUNTA'
        : '+ AFIRMATIVA'

  return (
    <section className="practice">
      <div className="practice-controls">
        <div className="voice-control">
          <label htmlFor="preset-select">Preset</label>
          <select
            id="preset-select"
            value={matrix.presetId || 'present-simple'}
            onChange={(e) => {
              onSelectPreset(e.target.value)
              setCursor(0)
              resetCardState()
            }}
          >
            {MATRIX_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.level}] {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="filters" role="group" aria-label="Polaridad de las frases">
          {POLARITIES.map((pol) => {
            const active = (matrix.polarities || ['aff']).includes(pol.id)
            return (
              <button
                key={pol.id}
                type="button"
                className={`pill ${active ? 'pill-active' : ''}`}
                onClick={() => {
                  onTogglePolarity(pol.id)
                  setCursor(0)
                  resetCardState()
                }}
              >
                {pol.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mode-bar">
        <div className="filters" role="group" aria-label="Modo científico de práctica">
          {STUDY_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`pill ${studyMode === m.id ? 'pill-active' : ''}`}
              onClick={() => chooseStudyMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="actions-row">
          {onOpenMatrix && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={onOpenMatrix}
            >
              Editar matriz
            </button>
          )}
          {dueTotalGlobal > 0 && onOpenReviewQueue && (
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={onOpenReviewQueue}
            >
              Repasar cola vencida ({dueTotalGlobal})
            </button>
          )}
        </div>
      </div>

      <div className="stats-row">
        <div className="stat">
          <span className="stat-value"><NumberTicker value={total} /></span>
          <span className="stat-label">frases</span>
        </div>
        <div className="stat">
          <span className="stat-value accent-green"><NumberTicker value={known} /></span>
          <span className="stat-label">aprendidas</span>
        </div>
        <div className="stat">
          <span className="stat-value accent-gold"><NumberTicker value={dueCount || learning} /></span>
          <span className="stat-label">{dueCount ? 'vencidas' : 'en repaso'}</span>
        </div>
        <div className="progress-wrap">
          <div
            className="progress-track"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={pct}
          >
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="progress-pct">{pct}%</span>
        </div>
      </div>

      <div className="combo-strip card">
        <div className="combo-strip-item">
          <span className="combo-strip-label">
            {combo >= 2 ? `🔥 Combo ${combo} seguidas` : 'Armá tu combo'}
            {mult > 1 && <strong className="combo-mult mono"> ×{mult} XP</strong>}
          </span>
          <span className="muted mono small">
            {combo < 10 ? `Próximo bonus en ${nextMilestone}` : 'Multiplicador máximo'}
          </span>
          <div className="progress-track combo-track">
            <div
              className={`progress-fill ${mult >= 2 ? 'combo-fill-max' : mult > 1 ? 'combo-fill-mid' : 'combo-fill-low'}`}
              style={{ width: `${comboFill}%` }}
            />
          </div>
        </div>

        <div className="combo-strip-item">
          <span className="combo-strip-label">Meta de hoy</span>
          <span className="muted mono small">{todayBucket.xp || 0}/{dailyGoalXp} XP</span>
          <div className="progress-track combo-track">
            <div
              className={`progress-fill ${dailyPct >= 100 ? 'combo-fill-goal' : 'combo-fill-low'}`}
              style={{ width: `${dailyPct}%` }}
            />
          </div>
        </div>
      </div>

      <SpotlightCard
        spotlightColor="rgba(184, 61, 34, 0.085)"
        className={`card phrase-card ${reaction ? `react-${reaction.kind}` : ''}`}
      >
        <div className="card-head">
          <div className="filters" role="group" aria-label="Filtrar frases">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`pill ${filter === f.id ? 'pill-active' : ''}`}
                onClick={() => chooseFilter(f.id)}
              >
                {f.id === 'due' && dueCount > 0 ? `${f.label} (${dueCount})` : f.label}
              </button>
            ))}
          </div>
          <div className="card-head-right">
            <button
              type="button"
              className="icon-btn"
              onClick={goRandomOrder}
              title="Mezclar el orden de las frases"
              aria-label="Mezclar el orden de las frases"
            >
              ⤮
            </button>
            {leech && (
              <span className="leech-badge" title="Fallada 3+ veces. Creá un ejemplo personal para destrabarla.">
                Difícil
              </span>
            )}
            <span className={`status-chip status-${status}`}>
              {STATUS_LABEL[status]}
              {currentEntry?.intervalDays > 0 ? ` · ${formatInterval(currentEntry.intervalDays)}` : ''}
            </span>
          </div>
        </div>

        {current ? (
          <>
            <div className="counter">
              N.º {cursorIndex + 1} de {pool.length}
              <span className="counter-dim">
                {' '}· {current.level} · {current.polarity === 'neg' ? 'negativa' : current.polarity === 'q' ? 'pregunta' : 'afirmativa'}
                {current.topic_id ? ` · ${current.topic_id}` : ''}
              </span>
              {current.topic_id && onOpenStudy && (
                <button
                  type="button"
                  className="link-btn counter-study-link"
                  onClick={() => onOpenStudy(current.topic_id)}
                >
                  Teoría / Workbook →
                </button>
              )}
            </div>

            {studyMode === 'recall' && !answerVisible && (
              <div className="recall-prompt-panel">
                <span className="polarity-pill mono">{polarityLabel}</span>
                <p className="recall-es">{current.es}</p>
                <p className="muted small">
                  Decí la frase completa en inglés en voz alta (o escribila abajo) <strong>antes</strong> de revelar la respuesta.
                </p>
              </div>
            )}

            {studyMode === 'cloze' && cloze && !answerVisible && (
              <div className="recall-prompt-panel">
                <span className="polarity-pill mono">{cloze.hint}</span>
                <p className="phrase cloze-phrase" aria-live="polite">
                  {cloze.parts.map((part, i) =>
                    part.blank ? (
                      <span key={i} className="cloze-blank">_____</span>
                    ) : (
                      <span key={i}>{part.text} </span>
                    ),
                  )}
                </p>
                <p className="translation">{current.es}</p>
              </div>
            )}

            {isHiddenMode && !answerVisible && (
              <div className="recall-input-row">
                <input
                  ref={inputRef}
                  type="text"
                  className="input"
                  value={typed}
                  onChange={(e) => {
                    const next = e.target.value
                    if (next.length < typed.length) playErase()
                    setTyped(next)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCheckOrReveal()
                  }}
                  placeholder={
                    mic.listening
                      ? 'Escuchando en inglés… hablá claro'
                      : studyMode === 'cloze'
                        ? 'Completá la estructura faltante (ej. doesn’t want to)…'
                        : 'Escribí o usá el mic para auto-corregirte…'
                  }
                  aria-label="Respuesta de recuerdo activo"
                />
                {mic.supported && (
                  <button
                    type="button"
                    className={`btn btn-ghost btn-mic ${mic.listening ? 'btn-mic-on' : ''}`}
                    onClick={toggleMic}
                    aria-label={mic.listening ? 'Detener micrófono' : 'Responder hablando'}
                    title={mic.listening ? 'Detener micrófono' : 'Responder con micrófono (en-US)'}
                  >
                    {mic.listening ? '● Escuchando' : 'Mic'}
                  </button>
                )}
                <button type="button" className="btn btn-primary" onClick={handleCheckOrReveal}>
                  {typed.trim() ? 'Comprobar' : 'Mostrar respuesta'}
                </button>
              </div>
            )}
            {isHiddenMode && !answerVisible && (mic.interim || mic.error) && (
              <p className={`small ${mic.error ? 'accent-gold' : 'muted'}`}>
                {mic.error || `Escuchado: "${mic.interim}"`}
              </p>
            )}

            {answerVisible && (
              <>
                <p className="phrase" aria-live="polite">
                  {current.polarity === 'q' ? (
                    <>
                      <span className="seg seg-m">{current.m_text?.split(' … ')[0]}</span>{' '}
                      <span className="seg seg-s">{current.s_text}</span>{' '}
                      {current.m_text?.includes(' … ') && (
                        <>
                          <span className="seg seg-m">{current.m_text.split(' … ')[1]}</span>{' '}
                        </>
                      )}
                      <span className="seg seg-a">{current.a_text}</span>
                      <span className="period">?</span>
                    </>
                  ) : (
                    <>
                      <span className="seg seg-s">{current.s_text}</span>{' '}
                      <span className="seg seg-m">{current.m_text}</span>{' '}
                      <span className="seg seg-a">{current.a_text}</span>
                      <span className="period">.</span>
                    </>
                  )}
                </p>

                {verdict && !verdict.empty && (
                  <div className={`diff-card ${verdict.exact ? 'react-hit' : ''}`}>
                    <div className="panel-head">
                      <span className={verdict.exact ? 'accent-green' : 'accent-gold'}>
                        {verdict.exact ? '¡Producción exacta!' : `Precisión: ${verdict.accuracy}%`}
                      </span>
                      {verdict.missed?.length > 0 && (
                        <span className="muted small">
                          Revisá: <strong>{verdict.missed.join(', ')}</strong>
                        </span>
                      )}
                    </div>
                    <p className="diff-tokens">
                      {verdict.tokens.map((t, idx) => (
                        <span key={`${t.word}-${idx}`} className={`diff-tok diff-${t.status}`}>
                          {t.word}
                        </span>
                      ))}
                    </p>
                  </div>
                )}

                <div className="translation-row">
                  {showEs ? (
                    <p className="translation">{current.es}</p>
                  ) : (
                    <p className="translation translation-hidden">Glosa oculta</p>
                  )}
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      playFelt()
                      setShowEs((v) => !v)
                    }}
                  >
                    {showEs ? 'Ocultar glosa' : 'Ver glosa'}
                  </button>
                </div>

                {l1Trap && (
                  <div className="science-tip-box">
                    <strong>Contraste ES → EN:</strong> {l1Trap.title}. {l1Trap.tip}
                  </div>
                )}

                <div className="actions-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => speech.speak(current.text)}
                  >
                    {speech.speaking ? 'Hablando…' : 'Escuchar'} <kbd>Espacio</kbd>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    title="Reproduce palabra por palabra con pausas claras"
                    onClick={() => speech.speakSlowWords(current.text)}
                  >
                    Por palabras
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={goNext}>
                    Otra frase <kbd>→</kbd>
                  </button>
                </div>

                {(() => {
                  const rec = suggestGrade(verdict)
                  return (
                    <div className="grade-row grade-row-3">
                      <button
                        type="button"
                        className={`btn btn-grade btn-again${rec === 'again' ? ' btn-grade-suggested' : ''}`}
                        onClick={() => grade('again')}
                      >
                        <span className="grade-title">
                          Otra vez {rec === 'again' && <span className="grade-rec">Sugerido</span>}
                        </span>
                        <span className="grade-meaning">Intentar de nuevo</span>
                        <span className="grade-sub">{intervals.again} <kbd>1</kbd></span>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-grade btn-good${rec === 'good' ? ' btn-grade-suggested' : ''}`}
                        onClick={() => grade('good')}
                      >
                        <span className="grade-title">
                          Bien {rec === 'good' && <span className="grade-rec">Sugerido</span>}
                        </span>
                        <span className="grade-meaning">Casi bien / dudé</span>
                        <span className="grade-sub">{intervals.good} <kbd>2</kbd></span>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-grade btn-known${rec === 'easy' ? ' btn-grade-suggested' : ''}`}
                        onClick={() => grade('easy')}
                      >
                        <span className="grade-title">
                          Fácil {rec === 'easy' && <span className="grade-rec">Sugerido</span>}
                        </span>
                        <span className="grade-meaning">Salió sin pensar</span>
                        <span className="grade-sub">{intervals.easy} <kbd>3</kbd></span>
                      </button>
                    </div>
                  )
                })()}
              </>
            )}

            <p className="tip">
              {studyMode === 'recall'
                ? 'Ciencia: recordar en voz alta antes de mirar (efecto testing) multiplica la retención frente a releer.'
                : studyMode === 'cloze'
                  ? 'Ciencia: recuperar el hueco gramatical automatiza el auxiliar y la conjugación sin pensar reglas.'
                  : 'Decí la frase en voz alta en afirmativa, negativa y pregunta cambiando una sola pieza por vez.'}
            </p>
          </>
        ) : (
          <div className="empty-state">
            <div className="empty-emoji" aria-hidden="true">∅</div>
            <p>
              {filter === 'due'
                ? 'No hay frases vencidas en este preset ahora mismo.'
                : filter === 'known'
                  ? 'Todavía no marcaste frases como aprendidas.'
                  : filter === 'pending'
                    ? '¡Ya no quedan frases pendientes!'
                    : 'No hay frases. Revisá la matriz.'}
            </p>
            <div className="actions-row">
              <button type="button" className="btn btn-primary" onClick={() => chooseFilter('all')}>
                Ver todas
              </button>
            </div>
          </div>
        )}
      </SpotlightCard>

      <div className="voice-row">
        <div className="voice-control">
          <label htmlFor="voice">Voz</label>
          {speech.supported ? (
            <>
              <select
                id="voice"
                value={speech.voiceURI}
                onChange={(e) => {
                  const uri = e.target.value
                  speech.chooseVoice(uri)
                  speech.speak('Hi! Let us practice English together.', { voiceURI: uri })
                }}
              >
                {speech.voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => speech.speak(currentText || 'Hello, nice to meet you!')}
              >
                Probar
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                title="Reproduce palabra por palabra con pausas claras"
                onClick={() => speech.speakSlowWords(currentText || 'Hello, nice to meet you!')}
              >
                Por palabras
              </button>
            </>
          ) : (
            <span className="muted">La síntesis de voz no está disponible en este entorno.</span>
          )}
        </div>
        <div className="voice-control">
          <label htmlFor="rate">
            Velocidad <span className="muted">{speech.rate.toFixed(2)}×</span>
          </label>
          <input
            id="rate"
            type="range"
            min="0.4"
            max="1.2"
            step="0.05"
            value={speech.rate}
            onChange={(e) => speech.changeRate(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="groups-grid">
        {phraseGroups.map((g) => (
          <div className="card group-card" key={g.id}>
            <h3 className={g.className}>
              {g.title} ({g.items.length})
            </h3>
            {g.items.length === 0 ? (
              <p className="muted small">
                {g.id === 'known'
                  ? 'Calificá frases como «Bien» o «Fácil» para verlas acá.'
                  : g.id === 'learning'
                    ? 'Las frases que marques «Otra vez» aparecen acá.'
                    : 'Todo practicado en el preset actual.'}
              </p>
            ) : (
              <ul className="phrase-list">
                {g.items.slice(0, 60).map((p) => {
                  const entry = srs[phraseKey(p.text)]
                  return (
                    <li key={p.text} className="phrase-list-row">
                      <div className="phrase-list-copy">
                        <span className="li-en">{p.text}</span>
                        <span className="li-es">
                          {p.es}
                          {entry?.intervalDays > 0 ? ` · próx: ${formatInterval(entry.intervalDays)}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="phrase-play-btn"
                        aria-label={`Escuchar ${p.text}`}
                        title="Escuchar frase"
                        onClick={() => speech.speak(p.text)}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        </svg>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
