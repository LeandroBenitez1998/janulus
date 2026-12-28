import { useEffect, useMemo, useState } from 'react'
import { loadVocab } from '../content.js'
import ClipsPanel from './ClipsPanel.jsx'
import DictationPanel from './DictationPanel.jsx'
import IeltsAudioPanel from './IeltsAudioPanel.jsx'
import ShadowingPanel from './ShadowingPanel.jsx'

const MODES = [
  { id: 'dictation', label: 'Dictado corto' },
  { id: 'shadowing', label: 'Shadowing' },
  { id: 'ielts-audio', label: 'IELTS Audio (23)' },
  { id: 'clips', label: 'Clips / Video' },
]

export default function ListeningView({
  phrases,
  activeLevel,
  srs,
  speech,
  onGradeItem,
  onEnrollSrs,
  onAddToMatrix,
  onModeChange,
  onMistake,
}) {
  const [mode, setMode] = useState('dictation')

  useEffect(() => {
    onModeChange?.(mode)
  }, [mode, onModeChange])
  const [source, setSource] = useState('matrix')
  const [vocabExamples, setVocabExamples] = useState([])

  useEffect(() => {
    if (source !== 'vocab') return
    let alive = true
    loadVocab()
      .then((vc) => {
        if (!alive) return
        const out = []
        for (const t of Object.values(vc.topics || {})) {
          if (t.level !== activeLevel) continue
          for (const entry of t.entries || []) {
            if (entry.exampleEn) {
              out.push({
                text: entry.exampleEn,
                es: entry.exampleEs || '',
                level: t.level,
                source: 'vocab',
              })
            }
          }
        }
        setVocabExamples(out)
      })
      .catch(() => {
        if (alive) setVocabExamples([])
      })
    return () => {
      alive = false
    }
  }, [source, activeLevel])

  const items = useMemo(() => {
    if (source === 'vocab') return vocabExamples
    return phrases.map((p) => ({
      text: p.text,
      es: p.es,
      level: p.level,
      source: 'matrix',
    }))
  }, [source, phrases, vocabExamples])

  return (
    <section className="listening">
      <div className="study-topbar">
        <div className="filters" role="group" aria-label="Modo de oído">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`pill ${mode === m.id ? 'pill-active' : ''}`}
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode !== 'clips' && mode !== 'ielts-audio' && (
          <div className="filters" role="group" aria-label="Fuente de frases">
            <button
              type="button"
              className={`pill ${source === 'matrix' ? 'pill-active' : ''}`}
              onClick={() => setSource('matrix')}
            >
              Matriz actual ({phrases.length})
            </button>
            <button
              type="button"
              className={`pill ${source === 'vocab' ? 'pill-active' : ''}`}
              onClick={() => setSource('vocab')}
            >
              Ejemplos {activeLevel}
            </button>
          </div>
        )}
      </div>

      {mode === 'dictation' ? (
        <DictationPanel
          items={items}
          speech={speech}
          srs={srs}
          onGradeItem={onGradeItem}
          onMistake={onMistake}
        />
      ) : mode === 'shadowing' ? (
        <ShadowingPanel
          items={items}
          speech={speech}
          srs={srs}
          onGradeItem={onGradeItem}
          onMistake={onMistake}
        />
      ) : mode === 'ielts-audio' ? (
        <IeltsAudioPanel />
      ) : (
        <ClipsPanel
          speech={speech}
          srs={srs}
          onAddToMatrix={onAddToMatrix}
          onEnrollSrs={onEnrollSrs}
        />
      )}
    </section>
  )
}
