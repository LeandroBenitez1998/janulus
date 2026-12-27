import { useState } from 'react'
import {
  buildRetellFeedbackMessages,
  chatOllama,
  parseFeedbackJson,
  recordErrors,
} from '../ollama.js'
import { STARTER_STORIES } from '../stories.js'
import { useMic } from '../useMic.js'
import { deriveTutorState } from '../tutorState.js'
import FeedbackCard from './FeedbackCard.jsx'
import TutorAvatar from './TutorAvatar.jsx'

export default function RetellPanel({
  activeLevel,
  ollama,
  speech,
  onSaveSrs,
  onAddToMatrix,
  onErrorsUpdated,
  onSpeakingEvent,
}) {
  const defaultStory =
    STARTER_STORIES.find((s) => s.level === activeLevel) || STARTER_STORIES[0]
  const [storyId, setStoryId] = useState(defaultStory.id)
  const [customTitle, setCustomTitle] = useState('')
  const [customText, setCustomText] = useState('')
  const [hideStory, setHideStory] = useState(false)
  const [retell, setRetell] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const mic = useMic({ lang: 'en-US' })

  const isCustom = storyId === 'custom'
  const selected = STARTER_STORIES.find((s) => s.id === storyId) || defaultStory
  const storyTitle = isCustom ? customTitle || 'Custom story' : selected.title
  const storyText = isCustom ? customText : selected.text

  const evaluate = async () => {
    if (!retell.trim() || !storyText.trim() || busy) return
    if (!ollama.online) {
      setError('Ollama no está conectado. Iniciá `ollama serve` para corregir tu resumen.')
      return
    }
    mic.stop()
    setBusy(true)
    setError(null)
    try {
      const req = buildRetellFeedbackMessages({
        level: isCustom ? activeLevel : selected.level,
        storyTitle,
        storyText,
        learnerRetell: retell,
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
      const errs = [...(parsed?.topErrors || []), ...(parsed?.spanishCalques || [])]
      if (errs.length) {
        const updated = recordErrors(errs, isCustom ? activeLevel : selected.level, 'retell')
        onErrorsUpdated?.(updated)
      }
    } catch (err) {
      setError(err?.message || 'Error al evaluar el resumen')
    } finally {
      setBusy(false)
    }
  }

  const toggleMic = () => {
    if (mic.listening) {
      mic.stop()
    } else {
      mic.start((chunk) => setRetell((prev) => `${prev} ${chunk}`.trim()))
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
          <label htmlFor="story-select">Historia</label>
          <select
            id="story-select"
            value={storyId}
            onChange={(e) => {
              setStoryId(e.target.value)
              setFeedback(null)
              setHideStory(false)
            }}
          >
            {STARTER_STORIES.map((s) => (
              <option key={s.id} value={s.id}>
                [{s.level}] {s.title}
              </option>
            ))}
            <option value="custom">Pegar historia o artículo propio</option>
          </select>
        </div>

        <div className="actions-row">
          {storyText && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => speech.speak(storyText)}
            >
              Escuchar historia
            </button>
          )}
          {!isCustom && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setHideStory((v) => !v)}
            >
              {hideStory ? 'Mostrar texto' : 'Ocultar y resumir de memoria'}
            </button>
          )}
        </div>
      </div>

      <div className="card panel-card">
        {isCustom ? (
          <>
            <input
              type="text"
              className="input"
              placeholder="Título opcional"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
            <textarea
              className="input wb-textarea"
              rows={5}
              placeholder="Pegá un párrafo, historia o artículo en inglés…"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
            />
          </>
        ) : (
          <>
            <div className="panel-head">
              <h3>{selected.title}</h3>
              <span className="badge">{selected.level}</span>
            </div>
            {hideStory ? (
              <div className="blind-box">
                <p className="muted small">Texto oculto: contá la historia con tus propias palabras sin mirar.</p>
              </div>
            ) : (
              <p className="story-body">{selected.text}</p>
            )}
          </>
        )}
      </div>

      <div className="card panel-card">
        <div className="panel-head">
          <h3>Tu resumen (retelling)</h3>
          {mic.supported && (
            <button
              type="button"
              className={`btn btn-ghost btn-small ${mic.listening ? 'btn-recording' : ''}`}
              onClick={toggleMic}
            >
              {mic.listening ? 'Detener mic' : 'Contar con voz'}
            </button>
          )}
        </div>
        <textarea
          className="input wb-textarea"
          rows={4}
          value={retell}
          onChange={(e) => setRetell(e.target.value)}
          placeholder={
            mic.listening
              ? `Escuchando… ${mic.interim}`
              : 'Explicá en inglés qué pasó, sin traducir palabra por palabra…'
          }
        />
        {(error || mic.error) && (
          <div className="banner banner-error" role="alert">
            {error || mic.error}
          </div>
        )}
        <div className="actions-row">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={evaluate}
            disabled={busy || !retell.trim() || !storyText.trim()}
          >
            {busy ? `Analizando con ${ollama.model}…` : 'Corregir resumen'}
          </button>
        </div>
      </div>

      <FeedbackCard
        feedback={feedback}
        level={isCustom ? activeLevel : selected.level}
        onSaveSrs={onSaveSrs}
        onAddToMatrix={onAddToMatrix}
        speech={speech}
      />
      </div>

      <TutorAvatar
        state={tutorState}
        role="Coach de resumen (Retelling)"
        model={ollama.model}
        online={ollama.online}
        level={isCustom ? activeLevel : selected.level}
      />
    </div>
  )
}
