import { useEffect, useMemo, useRef, useState } from 'react'
import {
  formatSeconds,
  loadClips,
  parseTranscript,
  parseYouTubeId,
  saveClips,
} from '../listening.js'
import { getStatus, listeningKey } from '../srs.js'

const SPEEDS = [0.75, 0.9, 1, 1.25]

export default function ClipsPanel({ speech, srs, onAddToMatrix, onEnrollSrs }) {
  const [clips, setClips] = useState(loadClips)
  const [selectedId, setSelectedId] = useState(() => clips[0]?.id || '')
  const [hideTranscript, setHideTranscript] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formError, setFormError] = useState('')
  const [mediaUrl, setMediaUrl] = useState('')
  const [mediaType, setMediaType] = useState('audio')
  const [speed, setSpeed] = useState(1)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftYt, setDraftYt] = useState('')
  const [draftText, setDraftText] = useState('')
  const [draftLevel, setDraftLevel] = useState('A1')
  const mediaRef = useRef(null)

  useEffect(() => {
    return () => {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl)
    }
  }, [mediaUrl])

  const activeClip = clips.find((c) => c.id === selectedId) || clips[0] || null
  const cues = useMemo(() => parseTranscript(activeClip?.transcript || ''), [activeClip])
  const ytId = parseYouTubeId(activeClip?.youtubeUrl || '')

  const handleFile = (ev) => {
    const file = ev.target.files?.[0]
    if (!file) return
    if (mediaUrl) URL.revokeObjectURL(mediaUrl)
    const nextUrl = URL.createObjectURL(file)
    setMediaType(file.type.startsWith('video/') ? 'video' : 'audio')
    setMediaUrl(nextUrl)
  }

  const changeSpeed = (s) => {
    setSpeed(s)
    if (mediaRef.current) mediaRef.current.playbackRate = s
  }

  const jumpToCue = (cue) => {
    if (mediaRef.current && cue.start != null) {
      mediaRef.current.currentTime = cue.start
      mediaRef.current.play().catch(() => {})
    } else {
      speech.speak(cue.text, { rate: speed === 1 ? speech.rate : speed })
    }
  }

  const openNewClip = () => {
    setEditingId(null)
    setFormError('')
    setDraftTitle('')
    setDraftYt('')
    setDraftText('')
    setDraftLevel('A1')
    setEditing(true)
  }

  const openEditClip = () => {
    if (!activeClip) return
    setEditingId(activeClip.id)
    setFormError('')
    setDraftTitle(activeClip.title || '')
    setDraftYt(activeClip.youtubeUrl || '')
    setDraftText(activeClip.transcript || '')
    setDraftLevel(activeClip.level || 'A1')
    setEditing(true)
  }

  const saveNewClip = (ev) => {
    ev.preventDefault()
    const title = draftTitle.trim()
    const yt = draftYt.trim()
    const text = draftText.trim()
    if (!title) {
      setFormError('Poné un título para guardar el clip.')
      return
    }
    if (!text && !parseYouTubeId(yt)) {
      setFormError('Pegá una URL válida de YouTube o una transcripción.')
      return
    }
    setFormError('')
    if (editingId) {
      const updated = clips.map((c) =>
        c.id === editingId
          ? { ...c, title, youtubeUrl: yt, transcript: text, level: draftLevel }
          : c,
      )
      setClips(updated)
      saveClips(updated)
      setEditing(false)
      setEditingId(null)
      return
    }
    const next = {
      id: `clip-${Date.now()}`,
      title,
      youtubeUrl: yt,
      transcript: text,
      level: draftLevel,
    }
    const updated = [next, ...clips]
    setClips(updated)
    saveClips(updated)
    setSelectedId(next.id)
    setEditing(false)
  }

  const deleteClip = (id) => {
    if (clips.length <= 1) return
    const updated = clips.filter((c) => c.id !== id)
    setClips(updated)
    saveClips(updated)
    if (selectedId === id) setSelectedId(updated[0]?.id || '')
  }

  return (
    <div className="clips-panel">
      <div className="clips-toolbar">
        <div className="voice-control">
          <label htmlFor="clip-select">Clip</label>
          <select
            id="clip-select"
            value={activeClip?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {clips.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.level || 'B1'}] {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="actions-row">
          <button type="button" className="btn btn-ghost btn-small" onClick={openNewClip}>
            + Nuevo clip / .SRT
          </button>
          {activeClip && (
            <button type="button" className="btn btn-ghost btn-small" onClick={openEditClip}>
              Editar / transcripción
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setHideTranscript((v) => !v)}
          >
            {hideTranscript ? 'Mostrar transcripción' : 'Ocultar transcripción'}
          </button>
          {clips.length > 1 && activeClip && (
            <button
              type="button"
              className="btn btn-ghost btn-small btn-danger"
              onClick={() => deleteClip(activeClip.id)}
            >
              Eliminar
            </button>
          )}
        </div>
      </div>

      {editing && (
        <form className="card panel-card clip-form" onSubmit={saveNewClip}>
          <div className="panel-head">
            <h3>{editingId ? 'Editar clip / transcripción' : 'Guardar video o clip con transcripción'}</h3>
            <button type="button" className="link-btn" onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
          <div className="clip-form-grid">
            <input
              type="text"
              className="input"
              placeholder="Título del clip (ej. Entrevista tech 2 min)"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              required
            />
            <select
              className="input"
              aria-label="Nivel del clip"
              value={draftLevel}
              onChange={(e) => setDraftLevel(e.target.value)}
            >
              {['A1', 'A2', 'B1', 'B2', 'C1'].map((lv) => (
                <option key={lv} value={lv}>{lv}</option>
              ))}
            </select>
          </div>
          <input
            type="url"
            className="input"
            placeholder="URL de YouTube opcional (solo el video; el archivo local se carga abajo)"
            value={draftYt}
            onChange={(e) => setDraftYt(e.target.value)}
          />
          <textarea
            className="input wb-textarea"
            rows={5}
            placeholder="Opcional si ya pegaste URL de YouTube. Acepta .srt, .vtt, [00:12] texto o el copiado directo de YouTube (0:00 + línea abajo)."
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
          />
          {formError && <p className="science-tip-box science-tip-warn">{formError}</p>}
          <div className="actions-row">
            <button type="submit" className="btn btn-primary btn-small">
              {editingId ? 'Guardar cambios' : 'Guardar clip'}
            </button>
          </div>
        </form>
      )}

      <div className="card panel-card">
        <div className="practice-controls">
          <div className="voice-control">
            <label htmlFor="local-media">Audio / video local</label>
            <input
              id="local-media"
              type="file"
              accept="audio/*,video/*"
              onChange={handleFile}
              className="file-input"
            />
          </div>
          <div className="voice-control">
            <span>Velocidad</span>
            <div className="filters">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`pill ${speed === s ? 'pill-active' : ''}`}
                  onClick={() => changeSpeed(s)}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        </div>

        {mediaUrl ? (
          mediaType === 'video' ? (
            <video ref={mediaRef} src={mediaUrl} controls className="clip-media" />
          ) : (
            <audio ref={mediaRef} src={mediaUrl} controls className="clip-audio" />
          )
        ) : ytId ? (
          <div className="yt-wrap">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${ytId}`}
              title={activeClip?.title || 'YouTube'}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <p className="muted small">
            Cargá un audio/video local o guardá una URL de YouTube; si no, cada línea se reproduce con voz sintética al tocarla.
          </p>
        )}
      </div>

      <div className="card panel-card">
        <div className="panel-head">
          <h3>Líneas del clip</h3>
          <span className="badge">{cues.length}</span>
        </div>
        {cues.length === 0 ? (
          <p className="muted small">
            Video guardado sin transcripción. Para sumarla: abrí el video en YouTube → <strong>… → Mostrar transcripción</strong> → copiá todo → tocá <strong>Editar / transcripción</strong> y pegala (se formatea sola).
          </p>
        ) : (
        <ul className="cue-list">
          {cues.map((cue) => {
            const key = listeningKey(cue.text)
            const status = getStatus(srs, key)
            return (
              <li key={cue.id} className="cue-row">
                <button type="button" className="cue-play" onClick={() => jumpToCue(cue)}>
                  <span className="mono cue-time">{formatSeconds(cue.start)}</span>
                  <span className={`cue-text ${hideTranscript ? 'cue-blur' : ''}`}>
                    {cue.text}
                  </span>
                </button>
                <div className="cue-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => onAddToMatrix({ en: cue.text, es: `clip: ${activeClip?.title || ''}` })}
                  >
                    + Matriz
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    disabled={status !== 'new'}
                    onClick={() =>
                      onEnrollSrs(key, 'listening', {
                        text: cue.text,
                        level: activeClip?.level || '',
                        source: 'clip',
                      })
                    }
                  >
                    {status === 'new' ? '+ SRS' : 'En SRS'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
        )}
      </div>
    </div>
  )
}
