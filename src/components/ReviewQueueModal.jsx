import { useEffect, useMemo, useRef, useState } from 'react'
import { loadWorkbook } from '../content.js'
import { detectConnectedSpeech } from '../listening.js'
import { lookupPresetPhraseMeta } from '../presets.js'
import { detectL1Trap, getRecallVerdict } from '../science.js'
import { isLeech, normalizeLegacyGloss, previewIntervals, suggestGrade } from '../srs.js'
import { useMic } from '../useMic.js'

const KIND_LABEL = {
  phrase: 'Frase de matriz',
  vocab: 'Vocabulario',
  wb: 'Workbook',
  listening: 'Oído',
  speaking: 'Habla',
}

function parseWbExerciseId(item) {
  if (item?.meta?.exId) return item.meta.exId
  const match = String(item?.key || '').match(/^wb:([^:]+):/)
  return match ? match[1] : ''
}

function cleanInstructionText(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/\)([a-záéíóúñ])/gi, ') $1')
    .trim()
}

function getCardData(item, activePhraseMap, wbInstructionMap) {
  const meta = item?.meta || {}
  const kind = item?.kind || 'phrase'
  if (kind === 'vocab') {
    const rawTerm = String(meta.term || '')
    const [enPart, esPart] = rawTerm.includes(' — ') ? rawTerm.split(' — ') : [rawTerm, '']
    return {
      promptLabel: 'Recordá la expresión en inglés',
      prompt: esPart || rawTerm,
      subPrompt: meta.exampleEs || '',
      answer: enPart.trim() || rawTerm,
      extra: meta.exampleEn || '',
      audioText: meta.exampleEn || enPart.trim(),
      blindAudio: false,
      recoveredMeta: null,
    }
  }
  if (kind === 'wb') {
    const exId = parseWbExerciseId(item)
    const rawInstruction = meta.instruction || (exId ? wbInstructionMap?.get(exId) : '') || ''
    const instruction = cleanInstructionText(rawInstruction)
    const recoveredMeta =
      !meta.instruction && instruction
        ? { ...meta, ...(exId ? { exId } : {}), instruction }
        : null
    return {
      promptLabel: instruction ? 'Workbook · Consigna' : 'Completá o recordá la respuesta del workbook',
      instruction,
      prompt: meta.prompt || item.key,
      subPrompt: meta.topicId ? `Tema ${meta.topicId}` : '',
      answer: meta.answer || '',
      extra: '',
      audioText: meta.answer || '',
      blindAudio: false,
      recoveredMeta,
    }
  }
  if (kind === 'listening') {
    return {
      promptLabel: 'Escuchá sin leer y decí qué dice',
      prompt: 'Reproducí el audio para intentar recordarlo primero.',
      subPrompt: meta.es ? `Pista opcional: ${normalizeLegacyGloss(meta.es)}` : '',
      answer: meta.text || item.key.replace(/^listening:/, ''),
      extra: normalizeLegacyGloss(meta.es || ''),
      audioText: meta.text || '',
      blindAudio: true,
      recoveredMeta: null,
    }
  }
  if (kind === 'speaking') {
    const answer = meta.text || meta.better || item.key.replace(/^speaking:/, '')
    const prompt = meta.prompt || meta.heard || meta.es || ''
    if (!prompt && answer) {
      return {
        promptLabel: 'Escuchá sin leer y repetí la versión natural',
        prompt: 'Sin consigna guardada: escuchá el audio primero.',
        subPrompt: '',
        answer,
        extra: meta.whyEs || '',
        audioText: answer,
        blindAudio: true,
        recoveredMeta: null,
      }
    }
    return {
      promptLabel: 'Decí la versión natural en voz alta',
      prompt: prompt || 'Formulá la frase en inglés.',
      subPrompt: '',
      answer,
      extra: meta.whyEs || '',
      audioText: answer,
      blindAudio: false,
      recoveredMeta: null,
    }
  }
  const answer = meta.text || item.key.replace(/^phrase:/, '')
  let esGloss = meta.es ? normalizeLegacyGloss(meta.es) : ''
  let level = meta.level || ''
  let topicId = meta.topicId || ''
  let recoveredMeta = null

  if (!esGloss && answer) {
    const normKey = answer.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '').toLowerCase()
    const fromActive = activePhraseMap?.get(normKey)
    const fallback = fromActive || lookupPresetPhraseMeta(answer)
    if (fallback?.es) {
      esGloss = normalizeLegacyGloss(fallback.es)
      level = level || fallback.level || ''
      topicId = topicId || fallback.topicId || ''
      recoveredMeta = {
        ...meta,
        text: answer,
        es: esGloss,
        ...(level ? { level } : {}),
        ...(topicId ? { topicId } : {}),
      }
    }
  }

  if (!esGloss) {
    return {
      promptLabel: 'Escuchá sin leer y repetí o escribí la frase',
      prompt: 'Sin pista en español guardada: reproducí el audio primero.',
      subPrompt: level ? `Nivel ${level}${topicId ? ` · ${topicId}` : ''}` : '',
      answer,
      extra: '',
      audioText: answer,
      blindAudio: true,
      recoveredMeta: null,
    }
  }

  return {
    promptLabel: 'Producí la frase en inglés (sin traducir palabra por palabra)',
    prompt: esGloss,
    subPrompt: level ? `Nivel ${level}${topicId ? ` · ${topicId}` : ''}` : '',
    answer,
    extra: '',
    audioText: answer,
    blindAudio: false,
    recoveredMeta,
  }
}

export default function ReviewQueueModal({
  items,
  phrases = [],
  title = 'Repaso científico (SRS entrelazado)',
  speech,
  onGradeItem,
  onMistake,
  onClose,
}) {
  const [queue] = useState(() => items || [])
  const [idx, setIdx] = useState(0)
  const [typed, setTyped] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [verdict, setVerdict] = useState(null)
  const [doneCount, setDoneCount] = useState(0)
  const [wbInstructionMap, setWbInstructionMap] = useState(null)
  const inputRef = useRef(null)
  const mic = useMic({ lang: 'en-US' })

  const needsWbLookup = useMemo(
    () => (queue || []).some((it) => it?.kind === 'wb' && !it?.meta?.instruction),
    [queue],
  )

  useEffect(() => {
    if (!needsWbLookup) return undefined
    let alive = true
    loadWorkbook()
      .then((wb) => {
        if (!alive || !wb?.levels) return
        const map = new Map()
        for (const lvl of Object.values(wb.levels)) {
          for (const topic of lvl?.topics || []) {
            for (const ex of topic?.exercises || []) {
              if (ex?.id && ex?.instruction) {
                map.set(ex.id, ex.instruction)
              }
            }
          }
        }
        setWbInstructionMap(map)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [needsWbLookup])

  const activePhraseMap = useMemo(() => {
    const map = new Map()
    for (const p of phrases || []) {
      if (!p?.text || !p?.es) continue
      const k = String(p.text).trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '').toLowerCase()
      if (!map.has(k)) {
        map.set(k, { es: p.es, level: p.level || '', topicId: p.topic_id || '' })
      }
    }
    return map
  }, [phrases])

  const current = queue[idx] || null
  const card = useMemo(
    () => (current ? getCardData(current, activePhraseMap, wbInstructionMap) : null),
    [current, activePhraseMap, wbInstructionMap],
  )
  const intervals = useMemo(() => (current ? previewIntervals(current) : null), [current])
  const l1Trap = useMemo(() => (card?.answer ? detectL1Trap(card.answer) : null), [card])
  const csHits = useMemo(() => (card?.answer ? detectConnectedSpeech(card.answer) : []), [card])
  const leech = current ? isLeech(current) : false

  const handleReveal = () => {
    if (!card) return
    mic.stop()
    if (typed.trim() && card.answer) {
      const v = getRecallVerdict(typed, card.answer)
      setVerdict(v)
      if (!v.exact) {
        onMistake?.({
          expected: card.answer,
          heard: typed.trim(),
          source: 'srs',
          level: card.level || '',
        })
      }
    }
    setRevealed(true)
    if (card.audioText && !card.blindAudio) {
      speech.speak(card.audioText)
    }
  }

  const handleGrade = (grade) => {
    if (!current) return
    mic.stop()
    onGradeItem(current.key, grade, card?.recoveredMeta || current.meta || {}, current.kind || 'phrase')
    setDoneCount((n) => n + 1)
    setTyped('')
    setVerdict(null)
    setRevealed(false)
    setIdx((i) => i + 1)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        onClose()
        return
      }
      const tag = ev.target?.tagName
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA'
      if (!current) return
      if (!revealed) {
        if (ev.key === 'Enter' && !inInput) {
          ev.preventDefault()
          handleReveal()
        }
        return
      }
      if (ev.key === '1') handleGrade('again')
      else if (ev.key === '2') handleGrade('good')
      else if (ev.key === '3') handleGrade('easy')
      else if (ev.code === 'Space' && !inInput && card?.audioText) {
        ev.preventDefault()
        speech.speak(card.audioText)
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
      aria-labelledby="review-modal-title"
      onClick={onClose}
    >
      <div className="review-modal card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <div>
            <span className="mono muted small">{title}</span>
            <h2 id="review-modal-title">
              {current ? `Ítem ${idx + 1} de ${queue.length}` : '¡Cola despejada!'}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar repaso">
            ×
          </button>
        </div>

        <div className="progress-track review-progress">
          <div
            className="progress-fill combo-fill-goal"
            style={{ width: `${queue.length ? Math.round((Math.min(idx, queue.length) / queue.length) * 100) : 100}%` }}
          />
        </div>

        {!current ? (
          <div className="review-done">
            <div className="celebration-seal" aria-hidden="true">✓</div>
            <h3>Completaste {doneCount} repaso{doneCount === 1 ? '' : 's'} activos</h3>
            <p className="muted small">
              Recuperar de memoria antes de ver la respuesta fija las conexiones neuronales mucho mejor que releer.
            </p>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Volver
            </button>
          </div>
        ) : (
          <>
            <div className="review-meta-row">
              <span className={`kind-chip kind-${current.kind}`}>
                {KIND_LABEL[current.kind] || current.kind}
              </span>
              {leech && (
                <span className="leech-badge" title="Este ítem se falló 3+ veces. Conectalo con un ejemplo personal.">
                  Difícil ({current.lapses} fallos)
                </span>
              )}
              <span className="muted mono small">
                Facilidad {(current.ease || 2.5).toFixed(2)}
              </span>
            </div>

            <div className="review-prompt-box">
              <span className="muted small">{card.promptLabel}</span>
              {card.instruction && (
                <p className="small" style={{ margin: '6px 0 4px', color: 'var(--foreground)', lineHeight: 1.45 }}>
                  {card.instruction}
                </p>
              )}
              <p className="review-prompt-text">{card.prompt}</p>
              {card.subPrompt && !card.blindAudio && (
                <span className="muted small">{card.subPrompt}</span>
              )}
              {card.blindAudio && card.audioText && (
                <div className="actions-row" style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => speech.speak(card.audioText)}
                  >
                    Escuchar audio
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() =>
                      speech.speak(card.audioText, { rate: Math.min(speech.rate, 0.65) })
                    }
                  >
                    Lento ({Math.min(speech.rate, 0.65).toFixed(2)}×)
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    title="Reproduce palabra por palabra con pausas claras"
                    onClick={() => speech.speakSlowWords(card.audioText)}
                  >
                    Por palabras
                  </button>
                </div>
              )}
            </div>

            {!revealed && (
              <div className="review-attempt">
                <input
                  ref={inputRef}
                  type="text"
                  className="input"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleReveal()
                  }}
                  placeholder={mic.listening ? 'Escuchando en inglés…' : 'Escribí o usá el mic antes de revelar…'}
                  aria-label="Tu intento de recuerdo activo"
                />
                <div className="actions-row">
                  {mic.supported && (
                    <button
                      type="button"
                      className={`btn btn-ghost btn-mic ${mic.listening ? 'btn-mic-on' : ''}`}
                      onClick={() =>
                        mic.listening
                          ? mic.stop()
                          : mic.start((chunk) => setTyped((prev) => `${prev} ${chunk}`.trim()))
                      }
                    >
                      {mic.listening ? '● Escuchando' : 'Mic'}
                    </button>
                  )}
                  <button type="button" className="btn btn-primary" onClick={handleReveal}>
                    Comprobar / Mostrar respuesta
                  </button>
                </div>
                {(mic.interim || mic.error) && (
                  <p className={`small ${mic.error ? 'accent-gold' : 'muted'}`}>
                    {mic.error || `Escuchado: "${mic.interim}"`}
                  </p>
                )}
              </div>
            )}

            {revealed && (
              <div className="review-answer-box">
                <span className="mono muted small">RESPUESTA</span>
                <p className="review-answer-text">{card.answer}</p>
                {card.extra && <p className="muted small">{card.extra}</p>}

                {verdict && !verdict.empty && (
                  <div className={`diff-card ${verdict.exact ? 'react-hit' : ''}`}>
                    <span className={verdict.exact ? 'accent-green' : 'accent-gold'}>
                      {verdict.exact ? '¡Exacto!' : `Coincidencia: ${verdict.accuracy}%`}
                    </span>
                    <p className="diff-tokens">
                      {verdict.tokens.map((t, i) => (
                        <span key={`${t.word}-${i}`} className={`diff-tok diff-${t.status}`}>
                          {t.word}
                        </span>
                      ))}
                    </p>
                  </div>
                )}

                {card.audioText && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => speech.speak(card.audioText)}
                  >
                    Escuchar pronunciación <kbd>Espacio</kbd>
                  </button>
                )}

                {l1Trap && (
                  <div className="science-tip-box">
                    <strong>Trampa común (ES → EN):</strong> {l1Trap.title}. {l1Trap.tip}
                  </div>
                )}

                {csHits.length > 0 && (
                  <div className="science-tip-box science-tip-ear">
                    <strong>Habla rápida:</strong> {csHits[0].written} → <em>{csHits[0].spoken}</em> ({csHits[0].tip})
                  </div>
                )}

                {leech && (
                  <div className="science-tip-box science-tip-warn">
                    <strong>Estrategia anti-bloqueo:</strong> Este ítem te cuesta. Inventá 1 frase personal usándolo ahora mismo.
                  </div>
                )}

                {(() => {
                  const rec = suggestGrade(verdict)
                  return (
                    <div className="grade-row grade-row-3">
                      <button
                        type="button"
                        className={`btn btn-grade btn-again${rec === 'again' ? ' btn-grade-suggested' : ''}`}
                        onClick={() => handleGrade('again')}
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
                        onClick={() => handleGrade('good')}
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
                        onClick={() => handleGrade('easy')}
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
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
