import { useEffect, useMemo, useState } from 'react'
import { loadExamHistory } from '../exams.js'
import {
  chatOllama,
  checkOllama,
  loadErrorLog,
  loadOllamaModel,
  loadOllamaUrl,
  pickDefaultModel,
} from '../ollama.js'
import {
  buildGlobalRoadmapSteps,
  buildLearnerSnapshot,
  buildSectionGuidance,
  buildTutorSystemPrompt,
  detectReplyLang,
} from '../tutorContext.js'
import { playBreeze, playOrbit, playSweep } from '../sound.js'
import { useMic } from '../useMic.js'
import './TutorDock.css'

export default function TutorDock({
  tab,
  subMode = '',
  activeLevel,
  curriculum,
  lastTopicId,
  srs,
  strandsState,
  coachState,
  game,
  streak,
  placement,
  speech,
  onNavigate,
  onSpeakingEvent,
}) {
  const [open, setOpen] = useState(false)
  const [langMode, setLangMode] = useState('bilingual')
  const [micLang, setMicLang] = useState('es-AR')
  const [ollamaInfo, setOllamaInfo] = useState({
    online: false,
    url: loadOllamaUrl(),
    model: loadOllamaModel() || 'qwen3.5:0.8b',
  })
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dismissedTipTab, setDismissedTipTab] = useState('')
  const mic = useMic({ lang: micLang })

  const errorLog = useMemo(() => (open ? loadErrorLog() : []), [open])
  const examHistory = useMemo(() => (open ? loadExamHistory() : {}), [open])

  useEffect(() => {
    if (!open) return
    let alive = true
    const url = loadOllamaUrl()
    checkOllama(url).then((res) => {
      if (!alive) return
      const chosen = res.ok
        ? pickDefaultModel(res.models, loadOllamaModel())
        : loadOllamaModel() || 'qwen3.5:0.8b'
      setOllamaInfo({ online: res.ok, url, model: chosen })
    })
    return () => {
      alive = false
    }
  }, [open])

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

  const guidance = useMemo(
    () => buildSectionGuidance({ tab, subMode, snapshot }),
    [tab, subMode, snapshot],
  )

  const roadmap = useMemo(() => buildGlobalRoadmapSteps(snapshot), [snapshot])

  // Don't duplicate the full Prof. Julian panel when already on Habla -> tutor
  if (tab === 'speaking' && subMode === 'tutor') return null

  const sendMessage = async (overrideText) => {
    const text = String(overrideText ?? draft).trim()
    if (!text || busy) return
    if (!ollamaInfo.online) {
      setError('Ollama está offline. Iniciá `ollama serve` para chatear con Prof. Julian.')
      return
    }
    mic.stop()
    const nextMsgs = [...messages, { role: 'user', content: text }]
    setMessages(nextMsgs)
    if (overrideText === undefined) setDraft('')
    setError('')
    setBusy(true)
    playOrbit()
    try {
      const baseSystem = buildTutorSystemPrompt({ snapshot, langMode })
      const system = `${baseSystem}\n\nCURRENT VIEW IN JANULUS: ${guidance.sectionLabel}. Give practical advice matching what the learner is doing right now.`
      const reply = await chatOllama({
        baseUrl: ollamaInfo.url,
        model: ollamaInfo.model,
        system,
        messages: nextMsgs.slice(-8),
        temperature: 0.45,
        maxTokens: 200,
      })
      const cleaned = reply || 'No recibí respuesta del modelo.'
      setMessages([...nextMsgs, { role: 'assistant', content: cleaned }])
      onSpeakingEvent?.('speaking:turn')
    } catch (err) {
      setMessages(messages)
      if (overrideText === undefined) setDraft(text)
      setError(err?.message || 'Error al consultar Ollama')
    } finally {
      setBusy(false)
    }
  }

  const speakText = (text) => {
    const lang = detectReplyLang(text, langMode === 'es' ? 'es' : 'en')
    speech.speak(text, { lang: lang === 'es' ? 'es-AR' : 'en-US' })
  }

  const showNudgeDot = guidance.urgent && dismissedTipTab !== tab

  return (
    <div className="tutor-dock-root">
      {open && (
        <aside className="card tutor-drawer" aria-label="Acompañante Prof. Julian">
          <div className="tutor-drawer-head">
            <div className="tutor-drawer-id">
              <span className="tutor-mini-face" aria-hidden="true">
                <svg viewBox="0 0 40 40" width="32" height="32">
                  <circle cx="20" cy="20" r="19" fill="#efe6d6" stroke="#181411" strokeWidth="1.5" />
                  <path d="M9 36 C10 28, 30 28, 31 36" fill="#27313b" />
                  <path d="M13 28 C16 32, 24 32, 27 28" fill="#b83d22" />
                  <circle cx="20" cy="18" r="9" fill="#f0cfb0" stroke="#181411" strokeWidth="1.5" />
                  <path d="M11 16 C12 9, 28 9, 29 16 C25 12, 15 12, 11 16 Z" fill="#2d221c" />
                  <circle cx="16.5" cy="18" r="3" fill="none" stroke="#181411" strokeWidth="1.2" />
                  <circle cx="23.5" cy="18" r="3" fill="none" stroke="#181411" strokeWidth="1.2" />
                  <path d="M17 22.5 Q20 24.5 23 22.5" fill="none" stroke="#181411" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
              </span>
              <div>
                <strong>Prof. Julian</strong>
                <span className="mono muted small tutor-drawer-loc">{guidance.sectionLabel}</span>
              </div>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => setOpen(false)}
              aria-label="Cerrar acompañante"
            >
              Cerrar
            </button>
          </div>

          <div className="tutor-drawer-tip">
            <span className="mono tutor-tip-eyebrow">SUGERENCIA AHORA</span>
            <strong>{guidance.title}</strong>
            <p className="small muted">{guidance.body}</p>
            <div className="actions-row">
              {guidance.actionTab !== tab && (
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => {
                    onNavigate(guidance.actionTab)
                    setOpen(false)
                  }}
                >
                  {guidance.actionLabel}
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-small"
                disabled={busy}
                onClick={() =>
                  sendMessage(
                    `Estoy en "${guidance.sectionLabel}". Según mis datos reales, dame 1 consejo práctico y 1 ejercicio corto para ahora.`,
                  )
                }
              >
                Preguntarle cómo seguir
              </button>
            </div>
          </div>

          <div className="tutor-drawer-roadmap">
            <span className="mono muted small">TU RUTA SUGERIDA</span>
            {roadmap.map((step) => (
              <button
                key={step.id}
                type="button"
                className="tutor-step-btn"
                onClick={() => {
                  onNavigate(step.tab)
                  setOpen(false)
                }}
              >
                <span className="mono tutor-step-tag">{step.tag}</span>
                <span className="tutor-step-body">
                  <strong>{step.title}</strong>
                  <span className="muted small">{step.detail}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="tutor-drawer-chat">
            <div className="tutor-drawer-chat-head">
              <div className="filters">
                {[
                  { id: 'bilingual', label: 'ES/EN' },
                  { id: 'es', label: 'ES' },
                  { id: 'en', label: 'EN' },
                ].map((m) => (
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
              <span className={`mono small ${ollamaInfo.online ? 'accent-green' : 'muted'}`}>
                {ollamaInfo.online ? ollamaInfo.model : 'offline'}
              </span>
            </div>

            {messages.length > 0 && (
              <div className="tutor-drawer-log">
                {messages.map((m, i) => (
                  <div key={i} className={`tutor-msg tutor-msg-${m.role}`}>
                    <p>{m.content}</p>
                    {m.role === 'assistant' && (
                      <button type="button" className="link-btn small" onClick={() => speakText(m.content)}>
                        Escuchar
                      </button>
                    )}
                  </div>
                ))}
                {busy && <p className="muted small mono">Pensando…</p>}
              </div>
            )}

            {error && <p className="science-tip-box science-tip-warn small">{error}</p>}

            <div className="tutor-drawer-compose">
              <input
                type="text"
                name="tutor-dock-message"
                autoComplete="off"
                aria-label="Escribir pregunta o frase para Prof. Julian"
                className="input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sendMessage()
                }}
                placeholder={mic.listening ? `Escuchando… ${mic.interim}` : 'Duda en español o frase en inglés…'}
              />
              {mic.supported && (
                <button
                  type="button"
                  className={`btn btn-ghost btn-small ${mic.listening ? 'btn-recording' : ''}`}
                  onClick={() =>
                    mic.listening
                      ? mic.stop()
                      : mic.start((chunk) => setDraft((p) => `${p} ${chunk}`.trim()))
                  }
                  title="Hablar"
                >
                  {mic.listening ? '■' : 'Mic'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => sendMessage()}
                disabled={busy || !draft.trim()}
              >
                →
              </button>
            </div>
          </div>
        </aside>
      )}

      <button
        type="button"
        className={`tutor-fab ${open ? 'tutor-fab-open' : ''}`}
        onClick={() => {
          if (open) playSweep()
          else playBreeze()
          setOpen((v) => !v)
          setDismissedTipTab(tab)
        }}
        aria-expanded={open}
        aria-label="Abrir guía de Prof. Julian"
      >
        <svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true">
          <circle cx="20" cy="20" r="19" fill="#efe6d6" stroke="#181411" strokeWidth="1.5" />
          <path d="M9 36 C10 28, 30 28, 31 36" fill="#27313b" />
          <path d="M13 28 C16 32, 24 32, 27 28" fill="#b83d22" />
          <circle cx="20" cy="18" r="9" fill="#f0cfb0" stroke="#181411" strokeWidth="1.5" />
          <path d="M11 16 C12 9, 28 9, 29 16 C25 12, 15 12, 11 16 Z" fill="#2d221c" />
          <circle cx="16.5" cy="18" r="3" fill="none" stroke="#181411" strokeWidth="1.2" />
          <circle cx="23.5" cy="18" r="3" fill="none" stroke="#181411" strokeWidth="1.2" />
          <path d="M17 22.5 Q20 24.5 23 22.5" fill="none" stroke="#181411" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
        <span className="tutor-fab-label">{open ? 'Ocultar' : 'Prof. Julian'}</span>
        {showNudgeDot && !open && <span className="tutor-fab-dot" aria-label="Sugerencia nueva" />}
      </button>
    </div>
  )
}
