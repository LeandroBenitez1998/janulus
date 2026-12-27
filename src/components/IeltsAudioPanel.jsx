import { useEffect, useState } from 'react'
import { loadIeltsGuides } from '../content.js'

export default function IeltsAudioPanel() {
  const [guides, setGuides] = useState(null)
  const [category, setCategory] = useState('Todas')

  useEffect(() => {
    let alive = true
    loadIeltsGuides()
      .then((d) => {
        if (alive) setGuides(d)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  if (!guides) {
    return (
      <div className="card panel-card">
        <p className="muted small">Cargando las 23 grabaciones nativas IELTS…</p>
      </div>
    )
  }

  const audios = guides.listeningAudios || []
  const cats = ['Todas', ...Array.from(new Set(audios.map((a) => a.category)))]
  const filtered = category === 'Todas' ? audios : audios.filter((a) => a.category === category)

  return (
    <div className="wb-list">
      <div className="card panel-card exam-section">
        <div className="panel-head">
          <div>
            <h3>Audios reales nativos IELTS ({audios.length})</h3>
            <p className="muted small">
              Grabaciones nativas enlazadas desde <code>IELTSforFREE-listening.pdf</code>. Escuchá primero sin subtítulos para entrenar el oído real.
            </p>
          </div>
          <span className="badge">MP3 real</span>
        </div>

        <div className="filters">
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              className={`pill ${category === c ? 'pill-active' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="ielts-audio-grid">
          {filtered.map((a) => (
            <div className="ielts-audio-card" key={a.id}>
              <div className="panel-head">
                <strong>{a.title}</strong>
                <span className="badge">{a.category}</span>
              </div>
              <audio src={a.url} controls preload="none" className="mock-audio-el" />
              <a href={a.url} target="_blank" rel="noreferrer" className="link-btn small">
                Abrir MP3 ↗
              </a>
            </div>
          ))}
        </div>
      </div>

      {guides.signposts?.length > 0 && (
        <div className="card panel-card exam-section">
          <h3>Signpost words clave en Listening</h3>
          <ul className="docs-list">
            {guides.signposts.map((sp) => (
              <li key={sp} className="small">{sp}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
