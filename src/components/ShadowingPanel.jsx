import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { beginActiveCapture } from '../activeCapture.js'
import { shuffle } from '../data.js'
import { detectConnectedSpeech, diffDictation } from '../listening.js'
import { getStatus, listeningKey } from '../srs.js'
import { useMic } from '../useMic.js'

const REPEATS = [1, 2, 3]
const GAPS = [1500, 2500, 3500]

export default function ShadowingPanel({ items, speech, srs, onGradeItem, onMistake }) {
  const [seed, setSeed] = useState(0)
  const [cursor, setCursor] = useState(0)
  const [repeats, setRepeats] = useState(2)
  const [gapMs, setGapMs] = useState(2500)
  const [showText, setShowText] = useState(false)
  const [running, setRunning] = useState(false)
  const [stepLabel, setStepLabel] = useState('')
  const [spoken, setSpoken] = useState('')
  const [micResult, setMicResult] = useState(null)
  const [recording, setRecording] = useState(false)
  const [recUrl, setRecUrl] = useState('')
  const [recError, setRecError] = useState('')
  const timerRef = useRef(null)
  const activeRef = useRef(false)
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const recUrlRef = useRef('')
  const releaseRecCaptureRef = useRef(null)
  const mic = useMic({ lang: 'en-US' })
  const stopMic = mic.stop

  const deck = useMemo(() => shuffle(items, seed), [items, seed])
  const current = deck.length ? deck[Math.min(cursor, deck.length - 1)] : null
  const currentText = current?.text || ''
  const stopSpeech = speech.stop

  const releaseRecorder = useCallback(() => {
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop()
      } catch {
        /* ignore */
      }
    }
    if (releaseRecCaptureRef.current) {
      releaseRecCaptureRef.current()
      releaseRecCaptureRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setRecording(false)
  }, [])

  const clearRecordingUrl = useCallback(() => {
    if (recUrlRef.current) {
      URL.revokeObjectURL(recUrlRef.current)
      recUrlRef.current = ''
    }
    setRecUrl('')
  }, [])

  const stopLoop = useCallback(() => {
    activeRef.current = false
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setRunning(false)
    setStepLabel('')
    stopSpeech()
  }, [stopSpeech])

  useEffect(() => {
    return () => {
      activeRef.current = false
      if (timerRef.current) window.clearTimeout(timerRef.current)
      stopSpeech()
      stopMic()
      releaseRecorder()
      clearRecordingUrl()
    }
  }, [currentText, stopSpeech, stopMic, releaseRecorder, clearRecordingUrl])

  if (!current) {
    return (
      <div className="card panel-card">
        <p className="muted small">Sin frases disponibles para shadowing.</p>
      </div>
    )
  }

  const key = listeningKey(current.text)
  const status = getStatus(srs, key)
  const speechHits = detectConnectedSpeech(current.text)

  const startLoop = () => {
    stopLoop()
    activeRef.current = true
    setRunning(true)

    const runRound = (round) => {
      if (!activeRef.current) return
      setStepLabel(`Escuchando (${round}/${repeats})…`)
      speech.speak(current.text, {
        rate: speech.rate,
        onEnd: () => {
          if (!activeRef.current) return
          setStepLabel(`Repetí en voz alta (${(gapMs / 1000).toFixed(1)}s)…`)
          timerRef.current = window.setTimeout(() => {
            if (!activeRef.current) return
            if (round < repeats) {
              runRound(round + 1)
            } else {
              activeRef.current = false
              setRunning(false)
              setStepLabel('Tanda terminada. Calificá cómo te salió.')
            }
          }, gapMs)
        },
        onError: () => {
          activeRef.current = false
          setRunning(false)
          setStepLabel('')
        },
      })
    }

    runRound(1)
  }

  const resetPracticeState = () => {
    stopLoop()
    stopMic()
    releaseRecorder()
    clearRecordingUrl()
    setSpoken('')
    setMicResult(null)
    setRecError('')
  }

  const toggleMicCheck = () => {
    if (mic.listening) {
      mic.stop()
      if (spoken.trim() && micResult && !micResult.exact && micResult.accuracy < 90) {
        onMistake?.({
          expected: current.text,
          heard: spoken.trim(),
          source: 'shadowing',
          level: current.level || '',
        })
      }
      return
    }
    stopLoop()
    releaseRecorder()
    setSpoken('')
    setMicResult(null)
    mic.start((chunk) => {
      setSpoken((prev) => {
        const merged = `${prev} ${chunk}`.trim()
        setMicResult(diffDictation(merged, current.text))
        return merged
      })
    })
  }

  const toggleRecord = async () => {
    if (recording) {
      releaseRecorder()
      return
    }
    setRecError('')
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError('Tu navegador no soporta grabación de audio local.')
      return
    }
    stopLoop()
    stopMic()
    clearRecordingUrl()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      recorder.onstop = () => {
        if (releaseRecCaptureRef.current) {
          releaseRecCaptureRef.current()
          releaseRecCaptureRef.current = null
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        chunksRef.current = []
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob)
          recUrlRef.current = url
          setRecUrl(url)
        }
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop())
          streamRef.current = null
        }
        setRecording(false)
      }
      recorder.start()
      releaseRecCaptureRef.current = beginActiveCapture()
      setRecording(true)
    } catch {
      setRecError('No se pudo acceder al micrófono. Revisá el permiso del navegador.')
    }
  }

  const grade = (level) => {
    resetPracticeState()
    onGradeItem(
      key,
      level,
      { text: current.text, es: current.es || '', level: current.level || '', source: 'shadowing' },
      'listening',
    )
    if (deck.length > 1) {
      setCursor((cursor + 1) % deck.length)
      setShowText(false)
    }
  }

  return (
    <div className="card phrase-card">
      <div className="card-head">
        <span className="counter">
          Shadowing · N.º {Math.min(cursor, deck.length - 1) + 1} de {deck.length}
        </span>
        <div className="card-head-right">
          <button
            type="button"
            className="icon-btn"
            title="Mezclar frases"
            aria-label="Mezclar frases"
            onClick={() => {
              resetPracticeState()
              setSeed((s) => s + 1)
              setCursor(0)
            }}
          >
            ⤮
          </button>
          <span className={`status-chip status-${status}`}>
            {status === 'known' ? 'Aprendida' : status === 'learning' ? 'En repaso' : 'Nueva'}
          </span>
        </div>
      </div>

      <div className="practice-controls">
        <div className="voice-control">
          <span>Repeticiones</span>
          <div className="filters">
            {REPEATS.map((r) => (
              <button
                key={r}
                type="button"
                className={`pill ${repeats === r ? 'pill-active' : ''}`}
                onClick={() => setRepeats(r)}
              >
                {r}×
              </button>
            ))}
          </div>
        </div>
        <div className="voice-control">
          <span>Pausa para repetir</span>
          <div className="filters">
            {GAPS.map((g) => (
              <button
                key={g}
                type="button"
                className={`pill ${gapMs === g ? 'pill-active' : ''}`}
                onClick={() => setGapMs(g)}
              >
                {(g / 1000).toFixed(1)}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {showText ? (
        <div className="reveal-box">
          <p className="phrase shadow-phrase">{current.text}</p>
          {current.es && <p className="muted small">{current.es}</p>}
        </div>
      ) : (
        <div className="blind-box">
          <p className="muted">Modo ciego activo: imitá el ritmo y la entonación antes de leer.</p>
        </div>
      )}

      {stepLabel && <p className="shadow-status mono">{stepLabel}</p>}

      <div className="actions-row">
        {running ? (
          <button type="button" className="btn btn-ghost" onClick={stopLoop}>
            Detener loop
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={startLoop}>
            Iniciar loop ({repeats}×)
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => setShowText((v) => !v)}>
          {showText ? 'Ocultar texto' : 'Ver texto'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            resetPracticeState()
            if (deck.length > 1) {
              setCursor((cursor + 1) % deck.length)
              setShowText(false)
            }
          }}
        >
          Siguiente →
        </button>
      </div>

      <div className="actions-row">
        {mic.supported && (
          <button
            type="button"
            className={`btn btn-ghost btn-small ${mic.listening ? 'btn-mic-on' : ''}`}
            onClick={toggleMicCheck}
          >
            {mic.listening ? '● Escuchando… (detener)' : 'Chequear con Mic'}
          </button>
        )}
        <button
          type="button"
          className={`btn btn-ghost btn-small ${recording ? 'btn-mic-on' : ''}`}
          onClick={toggleRecord}
        >
          {recording ? '■ Detener grabación' : 'Grabar y escucharme'}
        </button>
        {recUrl && (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => speech.speak(current.text, { rate: speech.rate })}
          >
            Escuchar modelo
          </button>
        )}
      </div>

      {(mic.interim || mic.error || recError) && (
        <p className="muted small">
          {mic.error || recError || `Oyendo: "${mic.interim}"`}
        </p>
      )}

      {micResult && (
        <div className={`diff-card ${micResult.exact ? 'react-hit' : micResult.accuracy < 80 ? 'react-miss' : ''}`}>
          <div className="panel-head">
            <span className={micResult.exact ? 'accent-green' : 'accent-gold'}>
              {micResult.exact ? 'Inteligibilidad: 100%' : `Inteligibilidad: ${micResult.accuracy}%`}
            </span>
            {micResult.missed.length > 0 && (
              <span className="muted small">
                Faltó / no se entendió: <strong>{micResult.missed.join(', ')}</strong>
              </span>
            )}
          </div>
          <p className="diff-tokens" aria-live="polite">
            {micResult.tokens.map((t, idx) => (
              <span key={`${t.word}-${idx}`} className={`diff-tok diff-${t.status}`}>
                {t.word}
              </span>
            ))}
          </p>
          {spoken && <p className="muted small">Reconocido: &ldquo;{spoken}&rdquo; · Mide inteligibilidad, no entonación ni acento fino.</p>}
        </div>
      )}

      {recUrl && (
        <div className="mock-audio-box">
          <span className="mono muted small">TU GRABACIÓN (comparala con el modelo)</span>
          <audio src={recUrl} controls className="mock-audio-el" />
        </div>
      )}

      {showText && speechHits.length > 0 && (
        <div className="cs-list">
          <span className="cs-title">Foco de entonación / reducción:</span>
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

      <div className="grade-row grade-row-3">
        <button type="button" className="btn btn-grade btn-again" onClick={() => grade('again')}>
          <span className="grade-title">Otra vez</span>
          <span className="grade-sub">me trabé</span>
        </button>
        <button type="button" className="btn btn-grade btn-good" onClick={() => grade('good')}>
          <span className="grade-title">Bien</span>
          <span className="grade-sub">ritmo aceptable</span>
        </button>
        <button type="button" className="btn btn-grade btn-known" onClick={() => grade('easy')}>
          <span className="grade-title">Fácil</span>
          <span className="grade-sub">igual al audio</span>
        </button>
      </div>
    </div>
  )
}
