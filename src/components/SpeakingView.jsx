import { useCallback, useEffect, useState } from 'react'
import {
  checkOllama,
  DEFAULT_OLLAMA_URL,
  loadErrorLog,
  loadOllamaModel,
  loadOllamaUrl,
  pickDefaultModel,
  removeErrorById,
  saveOllamaModel,
  saveOllamaUrl,
} from '../ollama.js'
import { loadExamHistory } from '../exams.js'
import IeltsSpeakingModelsPanel from './IeltsSpeakingModelsPanel.jsx'
import RetellPanel from './RetellPanel.jsx'
import RoleplayPanel from './RoleplayPanel.jsx'
import TutorChatPanel from './TutorChatPanel.jsx'

const MODES = [
  { id: 'tutor', label: 'Prof. Julian (Tutor)' },
  { id: 'roleplay', label: 'Roleplay dirigido' },
  { id: 'retell', label: 'Resumir historia' },
  { id: 'ielts-models', label: 'Modelos IELTS (19)' },
  { id: 'errors', label: 'Mis errores' },
]

export default function SpeakingView({
  activeLevel,
  matrix,
  curriculum,
  lastTopicId,
  srs,
  strandsState,
  coachState,
  game,
  streak,
  placement,
  speech,
  onEnrollSrs,
  onAddToMatrix,
  onSpeakingEvent,
  onModeChange,
}) {
  const [mode, setMode] = useState('tutor')
  const [examHistory] = useState(loadExamHistory)

  useEffect(() => {
    onModeChange?.(mode)
  }, [mode, onModeChange])
  const [url, setUrl] = useState(loadOllamaUrl)
  const [models, setModels] = useState([])
  const [model, setModel] = useState(loadOllamaModel)
  const [online, setOnline] = useState(false)
  const [statusError, setStatusError] = useState(null)
  const [checking, setChecking] = useState(false)
  const [errorLog, setErrorLog] = useState(loadErrorLog)

  useEffect(() => {
    const onUpdated = (ev) => {
      if (Array.isArray(ev?.detail)) setErrorLog(ev.detail)
      else setErrorLog(loadErrorLog())
    }
    window.addEventListener('janulus:errors-updated', onUpdated)
    return () => window.removeEventListener('janulus:errors-updated', onUpdated)
  }, [])

  const refreshStatus = useCallback(
    async (targetUrl = url) => {
      setChecking(true)
      const res = await checkOllama(targetUrl)
      setOnline(res.ok)
      setModels(res.models)
      setStatusError(res.error)
      if (res.ok) {
        const chosen = pickDefaultModel(res.models, loadOllamaModel())
        setModel(chosen)
        saveOllamaModel(chosen)
      }
      setChecking(false)
    },
    [url],
  )

  useEffect(() => {
    let alive = true
    checkOllama(url).then((res) => {
      if (!alive) return
      setOnline(res.ok)
      setModels(res.models)
      setStatusError(res.error)
      if (res.ok) {
        const chosen = pickDefaultModel(res.models, loadOllamaModel())
        setModel(chosen)
        saveOllamaModel(chosen)
      }
      setChecking(false)
    })
    return () => {
      alive = false
    }
  }, [url])

  const changeModel = (nextModel) => {
    setModel(nextModel)
    saveOllamaModel(nextModel)
  }

  const changeUrl = (nextUrl) => {
    setUrl(nextUrl)
    saveOllamaUrl(nextUrl)
  }

  const localCount = models.filter((m) => !/[-:]cloud$/i.test(m)).length
  const cloudCount = models.length - localCount
  const ollama = { url, model: model || 'qwen3.5:0.8b', online, models }

  return (
    <section className="speaking">
      <div className="card panel-card ollama-bar">
        <div className="ollama-top">
          <div className="ollama-status">
            <span className={`status-chip ${online ? 'status-known' : 'status-learning'}`}>
              {checking ? 'Verificando…' : online ? `Ollama conectado` : 'Ollama sin conexión'}
            </span>
            <span className="muted small mono">
              {online
                ? `${localCount} local(es)${cloudCount ? ` · ${cloudCount} nube` : ''}`
                : statusError || '127.0.0.1:11434'}
            </span>
          </div>
          <div className="actions-row">
            {online && models.length > 0 && (
              <select
                className="input ollama-select"
                value={model}
                onChange={(e) => changeModel(e.target.value)}
                aria-label="Modelo Ollama"
              >
                {models.map((m) => (
                  <option key={m} value={m}>
                    {/[-:]cloud$/i.test(m) ? `${m} (nube · créditos)` : m}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => refreshStatus(url)}
              disabled={checking}
            >
              Reintentar
            </button>
          </div>
        </div>

        {!online && (
          <div className="ollama-help">
            <p className="muted small">
              Para activar el tutor local en tu Mac (M4 Pro 24 GB):
            </p>
            <pre className="ollama-cmd">ollama serve &amp;&amp; ollama pull qwen3.5:0.8b   # opcional C1: gemma4:e4b</pre>
            <details className="ollama-advanced">
              <summary className="muted small">Ajustar endpoint (por defecto usa proxy Vite {DEFAULT_OLLAMA_URL})</summary>
              <input
                type="text"
                className="input"
                value={url}
                onChange={(e) => changeUrl(e.target.value)}
                placeholder="/ollama o http://127.0.0.1:11434"
              />
            </details>
          </div>
        )}
      </div>

      <div className="study-topbar">
        <div className="filters" role="group" aria-label="Modo de habla">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`pill ${mode === m.id ? 'pill-active' : ''}`}
              onClick={() => setMode(m.id)}
            >
              {m.label}
              {m.id === 'errors' && errorLog.length > 0 ? ` (${errorLog.length})` : ''}
            </button>
          ))}
        </div>
        <span className="badge">Nivel {activeLevel}</span>
      </div>

      {mode === 'tutor' ? (
        <TutorChatPanel
          activeLevel={activeLevel}
          curriculum={curriculum}
          lastTopicId={lastTopicId}
          srs={srs}
          strandsState={strandsState}
          coachState={coachState}
          game={game}
          streak={streak}
          errorLog={errorLog}
          examHistory={examHistory}
          placement={placement}
          ollama={ollama}
          speech={speech}
          onSpeakingEvent={onSpeakingEvent}
        />
      ) : mode === 'roleplay' ? (
        <RoleplayPanel
          activeLevel={activeLevel}
          matrix={matrix}
          ollama={ollama}
          speech={speech}
          onSaveSrs={onEnrollSrs}
          onAddToMatrix={onAddToMatrix}
          onErrorsUpdated={setErrorLog}
          onSpeakingEvent={onSpeakingEvent}
        />
      ) : mode === 'retell' ? (
        <RetellPanel
          activeLevel={activeLevel}
          ollama={ollama}
          speech={speech}
          onSaveSrs={onEnrollSrs}
          onAddToMatrix={onAddToMatrix}
          onErrorsUpdated={setErrorLog}
          onSpeakingEvent={onSpeakingEvent}
        />
      ) : mode === 'ielts-models' ? (
        <IeltsSpeakingModelsPanel
          speech={speech}
          onSaveSrs={onEnrollSrs}
          onAddToMatrix={onAddToMatrix}
          onSpeakingEvent={onSpeakingEvent}
        />
      ) : (
        <div className="card panel-card">
          <div className="panel-head">
            <h3>Historial de errores detectados</h3>
            <span className="badge">{errorLog.length}</span>
          </div>
          {errorLog.length === 0 ? (
            <p className="muted small">
              Todavía no hay errores guardados. Se suman automáticamente desde Práctica, Dictado, Shadowing, Workbook, Cola SRS, Roleplay y Resumir historia.
            </p>
          ) : (
            <div className="feedback-errors">
              {errorLog.map((err) => {
                const betterText = String(err.better || '').trim()
                const norm = betterText.toLowerCase().replace(/\s+/g, ' ')
                let hash = 0
                for (let i = 0; i < norm.length; i += 1) hash = (hash * 31 + norm.charCodeAt(i)) >>> 0
                const errSrsKey = `speaking:err:${hash}`
                const inSrs = Boolean(srs?.[errSrsKey])
                return (
                  <div className="error-item" key={err.id}>
                    <div className="panel-head">
                      <span className="kind-chip kind-wb">{err.source}</span>
                      <span className="muted mono small">{err.level}</span>
                    </div>
                    {err.heard && <p className="error-heard">Tu intento: {err.heard}</p>}
                    {betterText && <p className="error-better">Objetivo: {betterText}</p>}
                    {err.whyEs && <p className="muted small">{err.whyEs}</p>}
                    <div className="actions-row" style={{ marginTop: 8 }}>
                      {betterText && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => speech.speak(betterText)}
                        >
                          Escuchar
                        </button>
                      )}
                      {betterText && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          disabled={inSrs}
                          onClick={() =>
                            onEnrollSrs?.(errSrsKey, 'speaking', {
                              level: err.level || activeLevel,
                              prompt: err.heard || err.whyEs || 'Corregí este error',
                              better: betterText,
                              text: betterText,
                              whyEs: err.whyEs || '',
                            })
                          }
                        >
                          {inSrs ? 'En SRS' : '+ SRS'}
                        </button>
                      )}
                      {betterText && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() =>
                            onAddToMatrix?.({
                              en: betterText.slice(0, 80),
                              es: err.heard || err.source || 'Error frecuente',
                            })
                          }
                        >
                          + Matriz
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => setErrorLog(removeErrorById(err.id))}
                      >
                        Resuelto
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
