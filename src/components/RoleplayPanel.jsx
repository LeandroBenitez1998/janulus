import { useMemo, useState } from 'react'
import {
  buildRoleplayFeedbackMessages,
  buildRoleplaySystem,
  chatOllama,
  parseFeedbackJson,
  recordErrors,
} from '../ollama.js'
import { ROLEPLAY_SCENES } from '../stories.js'
import { useMic } from '../useMic.js'
import { deriveTutorState } from '../tutorState.js'
import FeedbackCard from './FeedbackCard.jsx'
import TutorAvatar from './TutorAvatar.jsx'

export default function RoleplayPanel({
  activeLevel,
  matrix,
  ollama,
  speech,
  onSaveSrs,
  onAddToMatrix,
  onErrorsUpdated,
  onSpeakingEvent,
}) {
  const [sceneId, setSceneId] = useState(ROLEPLAY_SCENES[0].id)
  const [messages, setMessages] = useState([{ role: 'assistant', content: ROLEPLAY_SCENES[0].opener }])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const mic = useMic({ lang: 'en-US' })

  const scene = ROLEPLAY_SCENES.find((s) => s.id === sceneId) || ROLEPLAY_SCENES[0]
  const targetPatterns = useMemo(
    () => (matrix?.patterns || []).slice(0, 3).map((p) => p.text).filter(Boolean),
    [matrix],
  )

  const usedNow = useMemo(() => {
    const joined = messages
      .filter((m) => m.role === 'user')
      .map((m) => m.content.toLowerCase())
      .join(' ')
    return targetPatterns.filter((p) => joined.includes(p.toLowerCase()))
  }, [messages, targetPatterns])

  const switchScene = (id) => {
    const next = ROLEPLAY_SCENES.find((s) => s.id === id) || ROLEPLAY_SCENES[0]
    mic.stop()
    setSceneId(next.id)
    setMessages([{ role: 'assistant', content: next.opener }])
    setFeedback(null)
    setError(null)
    setDraft('')
  }

  const sendTurn = async () => {
    const text = draft.trim()
    if (!text || busy) return
    if (!ollama.online) {
      setError('Ollama no está conectado. Iniciá `ollama serve` arriba o revisá el modelo.')
      return
    }
    mic.stop()
    const nextMsgs = [...messages, { role: 'user', content: text }]
    setMessages(nextMsgs)
    setDraft('')
    setError(null)
    setBusy(true)
    try {
      const system = buildRoleplaySystem({ scene, level: activeLevel, targetPatterns })
      const reply = await chatOllama({
        baseUrl: ollama.url,
        model: ollama.model,
        system,
        messages: nextMsgs,
        temperature: 0.65,
      })
      const cleaned = reply || 'Could you tell me a bit more about that?'
      setMessages([...nextMsgs, { role: 'assistant', content: cleaned }])
      onSpeakingEvent?.('speaking:turn')
      if (autoSpeak) speech.speak(cleaned)
    } catch (err) {
      setMessages(messages)
      setDraft(text)
      setError(err?.message || 'Error al hablar con Ollama')
    } finally {
      setBusy(false)
    }
  }

  const requestFeedback = async () => {
    const userTurns = messages.filter((m) => m.role === 'user')
    if (!userTurns.length || busy) return
    if (!ollama.online) {
      setError('Ollama no está conectado para generar el feedback.')
      return
    }
    mic.stop()
    setBusy(true)
    setError(null)
    try {
      const req = buildRoleplayFeedbackMessages({
        level: activeLevel,
        targetPatterns,
        transcript: messages,
      })
      const raw = await chatOllama({
        baseUrl: ollama.url,
        model: ollama.model,
        system: req.system,
        messages: req.messages,
        temperature: 0.25,
        jsonMode: true,
      })
      const parsed = parseFeedbackJson(raw)
      setFeedback(parsed)
      onSpeakingEvent?.('speaking:feedback')
      if (parsed?.topErrors?.length) {
        const updated = recordErrors(parsed.topErrors, activeLevel, 'roleplay')
        onErrorsUpdated?.(updated)
      }
    } catch (err) {
      setError(err?.message || 'No se pudo generar el feedback')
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

  const tutorState = deriveTutorState({
    micListening: mic.listening,
    busy,
    speaking: speech.speaking,
    feedback,
    lastError: error,
  })

  return (
    <div className="speaking-panel tutor-layout">
      <div className="tutor-main">
      <div className="practice-controls">
        <div className="voice-control">
          <label htmlFor="scene-select">Escena</label>
          <select id="scene-select" value={sceneId} onChange={(e) => switchScene(e.target.value)}>
            {ROLEPLAY_SCENES.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
        </div>
        <div className="actions-row">
          <label className="third-check speak-toggle">
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
            />
            Leer respuestas en voz alta
          </label>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => switchScene(sceneId)}>
            Reiniciar escena
          </button>
        </div>
      </div>

      {targetPatterns.length > 0 && (
        <div className="card target-bar">
          <span className="muted small">Usá estos patrones de tu matriz actual:</span>
          <div className="pattern-chips">
            {targetPatterns.map((p) => {
              const hit = usedNow.includes(p)
              return (
                <span key={p} className={`status-chip ${hit ? 'status-known' : ''}`}>
                  {hit ? '✓ ' : ''}{p}
                </span>
              )
            })}
          </div>
        </div>
      )}

      <div className="card chat-card">
        <div className="chat-log" aria-live="polite">
          {messages.map((m, idx) => (
            <div key={idx} className={`chat-bubble chat-${m.role}`}>
              <div className="chat-meta">
                <span>{m.role === 'user' ? 'Vos' : 'Partner IA'}</span>
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => speech.speak(m.content)}
                  >
                    Escuchar
                  </button>
                )}
              </div>
              <p>{m.content}</p>
            </div>
          ))}
          {busy && <p className="muted small mono">Pensando con {ollama.model}…</p>}
        </div>

        {(error || mic.error) && (
          <div className="banner banner-error" role="alert">
            {error || mic.error}
          </div>
        )}

        <div className="chat-compose">
          <textarea
            name="roleplay-message"
            autoComplete="off"
            aria-label="Tu respuesta en inglés"
            className="input wb-textarea"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                sendTurn()
              }
            }}
            placeholder={
              mic.listening
                ? `Escuchando… ${mic.interim}`
                : 'Respondé en inglés (o tocá el micrófono)…'
            }
          />
          <div className="chat-compose-actions">
            {mic.supported && (
              <button
                type="button"
                className={`btn btn-ghost btn-small ${mic.listening ? 'btn-recording' : ''}`}
                onClick={toggleMic}
              >
                {mic.listening ? 'Detener mic' : 'Hablar (mic)'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={sendTurn}
              disabled={busy || !draft.trim()}
            >
              Enviar
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={requestFeedback}
              disabled={busy || !messages.some((m) => m.role === 'user')}
            >
              Terminar y corregir
            </button>
          </div>
        </div>
        <p className="muted small">
          Nota: el reconocimiento de voz del navegador suele «arreglar» errores chicos de pronunciación; revisá la transcripción antes de corregir.
        </p>
      </div>

      <FeedbackCard
        feedback={feedback}
        level={activeLevel}
        onSaveSrs={onSaveSrs}
        onAddToMatrix={onAddToMatrix}
        speech={speech}
      />
      </div>

      <TutorAvatar
        state={tutorState}
        role={`Roleplay · ${scene.title}`}
        model={ollama.model}
        online={ollama.online}
        level={activeLevel}
      />
    </div>
  )
}
