import { useEffect, useMemo, useRef, useState } from 'react'
import { shuffle } from '../data.js'
import { detectConnectedSpeech, diffDictation } from '../listening.js'
import { getStatus, listeningKey } from '../srs.js'

export default function DictationPanel({ items, speech, srs, onGradeItem, onMistake }) {
  const [seed, setSeed] = useState(0)
  const [cursor, setCursor] = useState(0)
  const [input, setInput] = useState('')
  const [result, setResult] = useState(null)
  const [revealed, setRevealed] = useState(false)
  const [graded, setGraded] = useState(false)
  const [slowRate, setSlowRate] = useState(false)
  const inputRef = useRef(null)

  const deck = useMemo(() => shuffle(items, seed), [items, seed])
  const current = deck.length ? deck[Math.min(cursor, deck.length - 1)] : null
  const currentText = current?.text || ''
  const stopSpeech = speech.stop

  useEffect(() => {
    stopSpeech()
  }, [currentText, stopSpeech])

  if (!current) {
    return (
      <div className="card panel-card">
        <p className="muted small">No hay frases cargadas todavía. Revisá la matriz o elegí otra fuente.</p>
      </div>
    )
  }

  const key = listeningKey(current.text)
  const status = getStatus(srs, key)
  const speechHits = detectConnectedSpeech(current.text)

  const slowTargetRate = Math.min(speech.rate, 0.65)
  const play = (useSlow = slowRate) => {
    speech.speak(current.text, { rate: useSlow ? slowTargetRate : speech.rate })
  }

  const resetForNext = (nextIdx) => {
    setCursor(nextIdx)
    setInput('')
    setResult(null)
    setRevealed(false)
    setGraded(false)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  const check = () => {
    if (!input.trim() || graded) return
    const diff = diffDictation(input, current.text)
    setResult(diff)
    setRevealed(true)
    setGraded(true)
    if (!diff.exact) {
      onMistake?.({
        expected: current.text,
        heard: input.trim(),
        source: 'dictado',
        level: current.level || '',
      })
    }
    onGradeItem(
      key,
      diff.exact ? 'easy' : diff.accuracy >= 80 ? 'good' : 'again',
      {
        text: current.text,
        es: current.es || '',
        level: current.level || '',
        source: current.source || 'matrix',
      },
      'listening',
      { isExact: diff.exact },
    )
  }

  const gradeManually = (grade) => {
    if (!graded) {
      onGradeItem(
        key,
        grade,
        {
          text: current.text,
          es: current.es || '',
          level: current.level || '',
          source: current.source || 'matrix',
        },
        'listening',
        { isExact: false },
      )
    }
    if (deck.length > 1) resetForNext((cursor + 1) % deck.length)
  }

  return (
    <div className="card phrase-card">
      <div className="card-head">
        <span className="counter">
          Dictado · N.º {Math.min(cursor, deck.length - 1) + 1} de {deck.length}
          {current.level ? ` · ${current.level}` : ''}
        </span>
        <div className="card-head-right">
          <button
            type="button"
            className="icon-btn"
            title="Mezclar frases"
            aria-label="Mezclar frases"
            onClick={() => {
              setSeed((s) => s + 1)
              resetForNext(0)
            }}
          >
            ⤮
          </button>
          <span className={`status-chip status-${status}`}>
            {status === 'known' ? 'Aprendida' : status === 'learning' ? 'En repaso' : 'Nueva'}
          </span>
        </div>
      </div>

      <p className="listen-hint">
        Escuchá primero <strong>sin leer</strong>, escribí lo que oíste y compará palabra por palabra.
      </p>

      <div className="actions-row">
        <button type="button" className="btn btn-primary" onClick={() => play(slowRate)}>
          {speech.speaking ? 'Reproduciendo…' : 'Escuchar'}
        </button>
        <button
          type="button"
          className={`btn btn-ghost ${slowRate ? 'btn-toggled' : ''}`}
          aria-pressed={slowRate}
          onClick={() => {
            const next = !slowRate
            setSlowRate(next)
            play(next)
          }}
        >
          Lento ({slowTargetRate.toFixed(2)}×)
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          title="Reproduce palabra por palabra con pausas claras"
          onClick={() => speech.speakSlowWords(current.text)}
        >
          Por palabras
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setRevealed((v) => !v)}
        >
          {revealed ? 'Ocultar texto' : 'Revelar texto'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => deck.length > 1 && resetForNext((cursor + 1) % deck.length)}
        >
          Siguiente →
        </button>
      </div>

      <div className="dictation-box">
        <input
          ref={inputRef}
          type="text"
          className="input dictation-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') check()
          }}
          placeholder="Escribí exactamente lo que escuchás…"
          aria-label="Transcripción del dictado"
        />
        <button type="button" className="btn btn-primary" onClick={check} disabled={!input.trim() || graded}>
          {graded ? 'Comprobado' : 'Comprobar'}
        </button>
      </div>

      {result && (
        <div className={`diff-card ${result.exact ? 'react-hit' : result.accuracy < 80 ? 'react-miss' : ''}`}>
          <div className="panel-head">
            <span className={result.exact ? 'accent-green' : 'accent-gold'}>
              {result.exact ? 'Exacto · 100%' : `Precisión: ${result.accuracy}%`}
            </span>
            {result.missed.length > 0 && (
              <span className="muted small">
                Faltó: <strong>{result.missed.join(', ')}</strong>
              </span>
            )}
          </div>
          <p className="diff-tokens" aria-live="polite">
            {result.tokens.map((t, idx) => (
              <span key={`${t.word}-${idx}`} className={`diff-tok diff-${t.status}`}>
                {t.word}
              </span>
            ))}
          </p>
        </div>
      )}

      {revealed && (
        <div className="reveal-box">
          <p className="reveal-en">{current.text}</p>
          {current.es && <p className="muted small">{current.es}</p>}
          {speechHits.length > 0 && (
            <div className="cs-list">
              <span className="cs-title">Cómo suena en habla rápida (connected speech):</span>
              {speechHits.map((hit) => (
                <div className="cs-item" key={hit.written}>
                  <span className="mono cs-pair">
                    {hit.written} → <strong>{hit.spoken}</strong>
                  </span>
                  <span className="muted small">{hit.tip}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grade-row grade-row-3">
        <button type="button" className="btn btn-grade btn-again" onClick={() => gradeManually('again')}>
          <span className="grade-title">Otra vez</span>
          <span className="grade-sub">no entendí</span>
        </button>
        <button type="button" className="btn btn-grade btn-good" onClick={() => gradeManually('good')}>
          <span className="grade-title">Bien</span>
          <span className="grade-sub">casi todo</span>
        </button>
        <button type="button" className="btn btn-grade btn-known" onClick={() => gradeManually('easy')}>
          <span className="grade-title">Fácil</span>
          <span className="grade-sub">lo entendí al vuelo</span>
        </button>
      </div>
    </div>
  )
}
