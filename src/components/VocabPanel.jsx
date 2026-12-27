import { useMemo, useState } from 'react'
import { getStatus, vocabKey } from '../srs.js'

export default function VocabPanel({
  vocab,
  linkedTopicIds,
  srs,
  speech,
  onAddToMatrix,
  onEnrollSrs,
}) {
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState('topic')
  const [addedIds, setAddedIds] = useState(() => new Set())

  const entries = useMemo(() => {
    if (!vocab?.topics) return []
    const q = query.trim().toLowerCase()
    const sourceTopics =
      scope === 'all'
        ? Object.values(vocab.topics)
        : (linkedTopicIds || []).map((id) => vocab.topics[id]).filter(Boolean)

    const out = []
    for (const topic of sourceTopics) {
      for (const entry of topic.entries || []) {
        if (q) {
          const hay = `${entry.term} ${entry.es} ${entry.exampleEn || ''}`.toLowerCase()
          if (!hay.includes(q)) continue
        }
        out.push({ ...entry, topicTitle: topic.title, level: topic.level })
        if (out.length >= 120) return out
      }
    }
    return out
  }, [vocab, linkedTopicIds, query, scope])

  const handleAdd = (entry) => {
    const ok = onAddToMatrix({ en: entry.term.toLowerCase(), es: entry.es })
    if (ok) {
      setAddedIds((prev) => new Set(prev).add(entry.id))
    }
  }

  return (
    <div className="vocab-panel">
      <div className="vocab-toolbar">
        <div className="filters" role="group" aria-label="Alcance de vocabulario">
          <button
            type="button"
            className={`pill ${scope === 'topic' ? 'pill-active' : ''}`}
            onClick={() => setScope('topic')}
          >
            Del tema ({linkedTopicIds?.length || 0})
          </button>
          <button
            type="button"
            className={`pill ${scope === 'all' ? 'pill-active' : ''}`}
            onClick={() => setScope('all')}
          >
            Todo A1–C1
          </button>
        </div>
        <input
          type="search"
          className="input vocab-search"
          placeholder="Buscar término, traducción o ejemplo…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar vocabulario"
        />
      </div>

      {entries.length === 0 ? (
        <div className="card panel-card">
          <p className="muted small">Sin entradas que coincidan con el filtro.</p>
        </div>
      ) : (
        <div className="vocab-grid">
          {entries.map((entry) => {
            const key = vocabKey(entry.id)
            const status = getStatus(srs, key)
            const sent = addedIds.has(entry.id)
            return (
              <div className="card vocab-card" key={entry.id}>
                <div className="vocab-card-head">
                  <div>
                    <span className="vocab-term">{entry.term}</span>
                    <span className="vocab-es"> — {entry.es}</span>
                  </div>
                  <span className="badge">{entry.level}</span>
                </div>
                {entry.exampleEn && (
                  <p className="vocab-example">
                    <span>{entry.exampleEn}</span>
                    {entry.exampleEs && <span className="muted"> · {entry.exampleEs}</span>}
                  </p>
                )}
                <div className="vocab-actions">
                  {entry.exampleEn && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => speech.speak(entry.exampleEn)}
                    >
                      Escuchar
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => handleAdd(entry)}
                    disabled={sent}
                  >
                    {sent ? 'En la matriz' : '+ A la matriz'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() =>
                      onEnrollSrs(key, 'vocab', {
                        level: entry.level,
                        term: `${entry.term} — ${entry.es}`,
                        exampleEn: entry.exampleEn,
                      })
                    }
                    disabled={status !== 'new'}
                  >
                    {status === 'new' ? '+ Al SRS' : status === 'known' ? 'Aprendida' : 'En SRS'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
