import { useMemo, useState } from 'react'
import { chatOllama } from '../ollama.js'
import {
  buildLearnerSnapshot,
  buildQuickPrompts,
  buildTutorSystemPrompt,
  detectReplyLang,
} from '../tutorContext.js'
import { playOrbit } from '../sound.js'
import { deriveTutorState } from '../tutorState.js'
import { useMic } from '../useMic.js'
import TutorAvatar from './TutorAvatar.jsx'

const LANG_MODES = [
  { id: 'bilingual', label: 'Bilingüe (ES/EN)' },
  { id: 'es', label: 'Solo Español' },
  { id: 'en', label: 'Solo Inglés' },
]

export default function TutorChatPanel({
  activeLevel,
  curriculum,
  lastTopicId,
  srs,
  strandsState,
  coachState,
  game,
  streak,
  errorLog,
  examHistory,
  placement,
  ollama,
  speech,
  onSpeakingEvent,
}) {
  const [langMode, setLangMode] = useState('bilingual')
  const [micLang, setMicLang] = useState('es-AR')
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [messages, setMessages] = useState(() => [
    {
      role: 'assistant',
      content:
        '¡Hola! Soy Prof. Julian y veo tus datos reales de Janulus (nivel, lecciones, SRS, 4 vías y errores). Preguntame en español cómo vas o qué te cuesta, o escribime en inglés para practicar.',
    },
  ])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const mic = useMic({ lang: micLang })

  const snapshot = useMemo(
    () =>
      buildLearnerSnapshot({
        activeLevel,
        curriculum,
        lastTopicId,
        srs,
        strandsState,
        coachState,
        game,
        streak,
        errorLog,
        examHistory,
        placement,
      }),
    [
      activeLevel,
      curriculum,
      lastTopicId,
      srs,
      strandsState,
      coachState,
      game,
      streak,
      errorLog,
      examHistory,
      placement,
    ],
  )

  const quickPrompts = useMemo(() => buildQuickPrompts(snapshot), [snapshot])
  const isSmallModel = /0\.8b|1b|1\.5b/i.test(ollama.model || '')

  const speakMessage = (text) => {
    const detected = detectReplyLang(text, langMode === 'es' ? 'es' : 'en')
    speech.speak(text, { lang: detected === 'es' ? 'es-AR' : 'en-US' })
  }

  const sendMessage = async (overrideText) => {
    const text = String(overrideText ?? draft).trim()
    if (!text || busy) return
    if (!ollama.online) {
      setError('Ollama no está conectado. Iniciá `ollama serve` arriba para charlar con Prof. Julian.')
      return
    }
    mic.stop()
    const nextMsgs = [...messages, { role: 'user', content: text }]
    setMessages(nextMsgs)
    if (overrideText === undefined) setDraft('')
    setError(null)
    setBusy(true)
    playOrbit()
    try {
      const system = buildTutorSystemPrompt({ snapshot, langMode })
      const reply = await chatOllama({
        baseUrl: ollama.url,
        model: ollama.model,
        system,
        messages: nextMsgs.slice(-10),
        temperature: 0.45,
        maxTokens: 260,
      })
      const cleaned = reply || 'No recibí respuesta del modelo. Probá de nuevo o cambiá de modelo local.'
      setMessages([...nextMsgs, { role: 'assistant', content: cleaned }])
      onSpeakingEvent?.('speaking:turn')
      if (autoSpeak) speakMessage(cleaned)
    } catch (err) {
      setMessages(messages)
      if (overrideText === undefined) setDraft(text)
      setError(err?.message || 'Error al consultar a Ollama')
    } finally {
      setBusy(false)
    }
  }

  const toggleMic = () => {
    if (mic.listening) {
      mic.stop()
    } else {
      mic.start((chunk) => setDraft((prev) => `${prev} ${chunk}`.trim()))
    }
  }

  const resetChat = () => {
    mic.stop()
    speech.stop()
    setError(null)
    setMessages([
      {
        role: 'assistant',
        content:
          langMode === 'en'
            ? `Hi! I'm Prof. Julian. I can see your real ${snapshot.activeLevel} progress. What should we practice right now?`
            : `Listo, reiniciamos la charla. Veo tu progreso real en ${snapshot.activeLevel}${snapshot.topicId ? ` (${snapshot.topicId})` : ''}. ¿En qué te ayudo ahora?`,
      },
    ])
  }

  const tutorState = deriveTutorState({
    micListening: mic.listening,
    busy,
    speaking: speech.speaking,
    feedback: null,
    lastError: error,
  })

  return (
    <div className="speaking-panel tutor-layout">
      <div className="tutor-main">
        <div className="practice-controls">
          <div className="filters" role="group" aria-label="Idioma del tutor">
            {LANG_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`pill ${langMode === m.id ? 'pill-active' : ''}`}
                onClick={() => {
                  setLangMode(m.id)
                  setMicLang(m.id === 'en' ? 'en-US' : 'es-AR')
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="actions-row">
            <label className="third-check speak-toggle">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
              />
              Leer en voz alta
            </label>
            <button type="button" className="btn btn-ghost btn-small" onClick={resetChat}>
              Limpiar
            </button>
          </div>
        </div>

        <div className="card tutor-context-strip" aria-label="Datos reales que ve Prof. Julian">
          <span className="mono muted small">LO QUE VE TU TUTOR:</span>
          <div className="pattern-chips">
            <span className="status-chip">{snapshot.activeLevel}{snapshot.topicId ? ` · ${snapshot.topicId}` : ''}</span>
            <span className="status-chip">{snapshot.srsDue} vencidos SRS</span>
            <span className="status-chip">
              Retención {snapshot.retentionPct != null ? `${snapshot.retentionPct}%` : '—'}
            </span>
            <span className="status-chip">Hoy {snapshot.strandsFormatted}</span>
            {snapshot.weakestStrand && (
              <span className="status-chip status-learning">Reforzar: {snapshot.weakestStrand}</span>
            )}
            <span className="status-chip">{snapshot.recentErrors.length} error(es)</span>
          </div>
        </div>

        {isSmallModel && ollama.online && (
          <p className="science-tip-box science-tip-warn small">
            Estás usando <code>{ollama.model}</code>: anda rápido para dudas cortas, pero para explicaciones finas de gramática o español↔inglés rinde mucho más <strong>gemma4:e4b</strong> o <strong>gpt-oss:20b</strong>.
          </p>
        )}

        <div className="card chat-card">
          <div className="tutor-quick-row">
            {quickPrompts.map((qp) => (
              <button
                key={qp.id}
                type="button"
                className="pill"
                disabled={busy}
                onClick={() => sendMessage(qp.text)}
              >
                {qp.label}
              </button>
            ))}
          </div>

          <div className="chat-log" aria-live="polite">
            {messages.map((m, idx) => (
              <div key={idx} className={`chat-bubble chat-${m.role}`}>
                <div className="chat-meta">
                  <span>{m.role === 'user' ? 'Vos' : 'Prof. Julian'}</span>
                  {m.role === 'assistant' && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => speakMessage(m.content)}
                    >
                      Escuchar
                    </button>
                  )}
                </div>
                <p>{m.content}</p>
              </div>
            ))}
            {busy && <p className="muted small mono">Revisando tus datos con {ollama.model}…</p>}
          </div>

          {(error || mic.error) && (
            <div className="banner banner-error" role="alert">
              {error || mic.error}
            </div>
          )}

          <div className="chat-compose">
            <textarea
              name="tutor-chat-message"
              autoComplete="off"
              aria-label="Mensaje para Prof. Julian"
              className="input wb-textarea"
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  sendMessage()
                }
              }}
              placeholder={
                mic.listening
                  ? `Escuchando (${micLang === 'es-AR' ? 'ES' : 'EN'})… ${mic.interim}`
                  : 'Preguntame en español sobre tu progreso/gramática o escribime en inglés…'
              }
            />
            <div className="chat-compose-actions">
              {mic.supported && (
                <>
                  <button
                    type="button"
                    className={`btn btn-ghost btn-small ${mic.listening ? 'btn-recording' : ''}`}
                    onClick={toggleMic}
                  >
                    {mic.listening ? 'Detener mic' : `Mic (${micLang === 'es-AR' ? 'ES' : 'EN'})`}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    disabled={mic.listening}
                    onClick={() => setMicLang((l) => (l === 'es-AR' ? 'en-US' : 'es-AR'))}
                    title="Cambiar idioma del micrófono"
                  >
                    {micLang === 'es-AR' ? 'Cambiar a EN' : 'Cambiar a ES'}
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => sendMessage()}
                disabled={busy || !draft.trim()}
              >
                {busy ? 'Pensando…' : 'Enviar'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <TutorAvatar
        state={tutorState}
        role={`Tutor personal · ${langMode === 'es' ? 'Español' : langMode === 'en' ? 'Inglés' : 'Bilingüe'}`}
        model={ollama.model}
        online={ollama.online}
        level={snapshot.activeLevel}
      />
    </div>
  )
}
