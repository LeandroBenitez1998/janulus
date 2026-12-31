import { useEffect, useMemo, useState } from 'react'
import { loadGrammar, loadIeltsPack, loadVocab, loadWorkbook } from '../content.js'
import { computeWorkbookProgress } from '../science.js'
import BranchedMenu from './BranchedMenu.jsx'
import GrammarPanel from './GrammarPanel.jsx'
import IeltsPanel from './IeltsPanel.jsx'
import VocabPanel from './VocabPanel.jsx'
import WorkbookPanel from './WorkbookPanel.jsx'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1']
const LEVEL_TITLES = {
  A1: 'A1 · Fundamentos',
  A2: 'A2 · Fluidez diaria',
  B1: 'B1 · Intermedio',
  B2: 'B2 · Intermedio alto',
  C1: 'C1 · Avanzado',
}
const SUBTABS = [
  { id: 'workbook', label: 'Workbook' },
  { id: 'grammar', label: 'Gramática' },
  { id: 'vocab', label: 'Vocabulario' },
  { id: 'ielts', label: 'IELTS · 75 Matrices' },
]

export default function StudyView({
  curriculum,
  activeLevel,
  onSelectLevel,
  selectedTopicId,
  onSelectTopic,
  srs,
  speech,
  onGradeItem,
  onEnrollSrs,
  onAddToMatrix,
  onOpenPreset,
  onSubtabChange,
  onMistake,
}) {
  const [subtab, setSubtab] = useState('workbook')

  useEffect(() => {
    onSubtabChange?.(subtab)
  }, [subtab, onSubtabChange])
  const [workbook, setWorkbook] = useState(null)
  const [grammar, setGrammar] = useState(null)
  const [vocab, setVocab] = useState(null)
  const [ieltsPack, setIeltsPack] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([loadWorkbook(), loadGrammar(), loadVocab(), loadIeltsPack().catch(() => null)])
      .then(([wb, gr, vc, ip]) => {
        if (!alive) return
        setWorkbook(wb)
        setGrammar(gr)
        setVocab(vc)
        setIeltsPack(ip)
      })
      .catch((err) => {
        if (!alive) return
        setError(err?.message || 'Error al cargar los datos de estudio')
      })
    return () => {
      alive = false
    }
  }, [])

  const topicIds = curriculum?.levels?.[activeLevel]?.topicIds || []
  const currentTopicId =
    selectedTopicId && curriculum?.topics?.[selectedTopicId]?.level === activeLevel
      ? selectedTopicId
      : topicIds[0]
  const meta = currentTopicId ? curriculum?.topics?.[currentTopicId] : null
  const wbTopic = currentTopicId ? workbook?.topics?.[currentTopicId] : null
  const currentWbProgress = wbTopic ? computeWorkbookProgress(wbTopic, srs) : null

  const branchItems = useMemo(() => {
    return LEVELS.map((lv) => {
      const ids = curriculum?.levels?.[lv]?.topicIds || []
      const children = ids
        .map((tid) => {
          const t = curriculum?.topics?.[tid]
          if (!t) return null
          const prog = workbook?.topics?.[tid]
            ? computeWorkbookProgress(workbook.topics[tid], srs)
            : null
          return {
            value: tid,
            level: lv,
            label: `${t.number}. ${t.title}`,
            badge: prog && prog.completed > 0 ? (prog.isComplete ? '✓' : `${prog.completed}/${prog.total}`) : '',
            done: Boolean(prog?.isComplete),
          }
        })
        .filter(Boolean)
      return {
        label: LEVEL_TITLES[lv] || lv,
        meta: `${children.length}`,
        children,
      }
    })
  }, [curriculum, workbook, srs])

  const activeLevelIdx = Math.max(0, LEVELS.indexOf(activeLevel))

  return (
    <section className="study">
      <div className="study-topbar">
        <div className="level-pills" role="group" aria-label="Elegir nivel">
          {LEVELS.map((lv) => (
            <button
              key={lv}
              type="button"
              className={`pill ${activeLevel === lv ? 'pill-active' : ''}`}
              onClick={() => onSelectLevel(lv)}
            >
              {lv}
            </button>
          ))}
        </div>

        <div className="filters" role="group" aria-label="Tipo de contenido">
          {SUBTABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill ${subtab === t.id ? 'pill-active' : ''}`}
              onClick={() => setSubtab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}

      <div className="study-layout">
        <aside className="card study-sidebar" aria-label="Temas A1 a C1">
          <div className="panel-head">
            <h3>Ruta A1 → C1</h3>
            <span className="badge">{topicIds.length} en {activeLevel}</span>
          </div>
          <BranchedMenu
            items={branchItems}
            openIndices={[activeLevelIdx]}
            active={currentTopicId || ''}
            width="100%"
            rowHeight={34}
            indent={28}
            trunk={10}
            radius={8}
            color="#181411"
            accentColor="#b83d22"
            lineColor="#d8cfc0"
            ariaLabel="Temas por nivel"
            onToggle={(idx) => {
              const lv = LEVELS[idx]
              if (lv && lv !== activeLevel) onSelectLevel(lv)
            }}
            onSelect={(tid, item) => {
              if (item?.level && item.level !== activeLevel) onSelectLevel(item.level)
              onSelectTopic(tid)
            }}
          />
        </aside>

        <div className="study-main">
          {subtab !== 'ielts' && meta && (
            <div className="study-topic-head study-topic-head-rich">
              <div className="study-topic-title-row">
                <span className="badge">{meta.id}</span>
                <h2>{meta.title}</h2>
                {currentWbProgress?.isComplete && (
                  <span className="wb-done-pill">✓ Workbook completo</span>
                )}
              </div>
              <div className="study-flow-bar">
                <button
                  type="button"
                  className={`pill ${subtab === 'grammar' ? 'pill-active' : ''}`}
                  onClick={() => setSubtab('grammar')}
                >
                  1. Leer Gramática
                </button>
                <span className="muted small" aria-hidden="true">→</span>
                <button
                  type="button"
                  className={`pill ${subtab === 'workbook' ? 'pill-active' : ''}`}
                  onClick={() => setSubtab('workbook')}
                >
                  2. Workbook{currentWbProgress ? ` (${currentWbProgress.completed}/${currentWbProgress.total})` : ''}
                </button>
                {meta.presetId && (
                  <>
                    <span className="muted small" aria-hidden="true">→</span>
                    <button
                      type="button"
                      className="pill"
                      onClick={() => onOpenPreset(meta.presetId)}
                    >
                      3. Práctica / Matriz
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {subtab === 'ielts' ? (
            <IeltsPanel
              pack={ieltsPack}
              srs={srs}
              speech={speech}
              onEnrollSrs={onEnrollSrs}
              onAddToMatrix={onAddToMatrix}
              onGradeItem={onGradeItem}
            />
          ) : !workbook || !grammar || !vocab ? (
            <div className="card panel-card">
              <p className="muted small">Cargando Workbook, Gramática y Vocabulario…</p>
            </div>
          ) : subtab === 'workbook' ? (
            <WorkbookPanel
              topic={wbTopic}
              presetId={meta?.presetId}
              srs={srs}
              speech={speech}
              onGradeItem={onGradeItem}
              onMistake={onMistake}
              onOpenPreset={onOpenPreset}
              onGoGrammar={() => setSubtab('grammar')}
            />
          ) : subtab === 'grammar' ? (
            <GrammarPanel
              sections={grammar.sections}
              allIds={meta?.grammarIds}
              topicId={meta?.id}
              wbProgress={currentWbProgress}
              presetId={meta?.presetId}
              srs={srs}
              speech={speech}
              onGoWorkbook={() => setSubtab('workbook')}
              onOpenPreset={onOpenPreset}
            />
          ) : (
            <VocabPanel
              vocab={vocab}
              linkedTopicIds={meta?.vocabTopicIds}
              srs={srs}
              speech={speech}
              onAddToMatrix={onAddToMatrix}
              onEnrollSrs={onEnrollSrs}
            />
          )}
        </div>
      </div>
    </section>
  )
}
