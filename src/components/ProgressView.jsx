import { useMemo, useRef, useState } from 'react'
import '../GlassDashboard.css'
import { flushDbSync, getDbSyncStatus, syncWithLocalDb } from '../dbSync.js'
import {
  buildAnkiTsv,
  buildBackupPayload,
  getBackupStatus,
  recordBackupAt,
  restoreBackupPayload,
  triggerDownload,
} from '../backup.js'
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENTS, getLevelInfo, mergeActivityWithFreezes } from '../gamification.js'
import { SCIENCE_PILLARS } from '../science.js'
import { computeFourStrandsFromTime, getStrandDailyTargets } from '../strands.js'
import { formatInterval, getRetentionStats, getSrsSummary, getStatus, phraseKey } from '../srs.js'
import ContributionSkyline from './ContributionSkyline.jsx'
import NumberTicker from './NumberTicker.jsx'
import StrandsFlowChart from './StrandsFlowChart.jsx'

const GROUPS = [
  { id: 'known', title: 'Aprendidas', className: 'group-known' },
  { id: 'learning', title: 'En repaso', className: 'group-learning' },
  { id: 'new', title: 'Sin practicar', className: 'group-new' },
]

const KIND_ROWS = [
  { id: 'phrase', label: 'Frases de matriz' },
  { id: 'listening', label: 'Oído (dictado / shadowing)' },
  { id: 'speaking', label: 'Habla (roleplay / retelling)' },
  { id: 'wb', label: 'Ítems de workbook' },
  { id: 'vocab', label: 'Chunks de vocabulario' },
]

export default function ProgressView({
  phrases,
  srs,
  coachState,
  game,
  strandsState,
  streak = 0,
  placement,
  onNavigate,
  onOpenPlacement,
  onOpenLeeches,
  onResetProgress,
}) {
  const [strandScope, setStrandScope] = useState('today')
  const [achCategory, setAchCategory] = useState('all')
  const summary = getSrsSummary(srs)
  const retention = getRetentionStats(srs)
  const strands = useMemo(
    () => computeFourStrandsFromTime(strandsState, { scope: strandScope }),
    [strandsState, strandScope],
  )
  const sessionMode = coachState?.sessionMode || 'deep'
  const dailyTargets = useMemo(() => getStrandDailyTargets(sessionMode), [sessionMode])
  const totalDailyTargetMin = dailyTargets.input + dailyTargets.output + dailyTargets.focus + dailyTargets.fluency
  const lvl = getLevelInfo(game?.xp || 0)
  const unlockedSet = new Set(game?.unlockedAchievements || [])
  const fileRef = useRef(null)
  const [backupStatus, setBackupStatus] = useState(() => getBackupStatus())
  const [dbStatus, setDbStatus] = useState(() => getDbSyncStatus())
  const [syncMsg, setSyncMsg] = useState('')

  const handleSyncDb = async () => {
    setSyncMsg('Sincronizando…')
    const res = await flushDbSync()
    setDbStatus(getDbSyncStatus())
    if (res.ok) {
      setSyncMsg(`Guardado en SQLite (${res.saved} claves).`)
    } else {
      await syncWithLocalDb()
      setDbStatus(getDbSyncStatus())
      setSyncMsg('Server Blood offline. Levantalo con: bun run server:start')
    }
  }

  const handleExportBackup = () => {
    const payload = buildBackupPayload()
    const stamp = new Date().toISOString().slice(0, 10)
    triggerDownload(JSON.stringify(payload, null, 2), `janulus-backup-${stamp}.json`, 'application/json')
    recordBackupAt()
    setBackupStatus(getBackupStatus())
  }

  const handleExportAnki = () => {
    const tsv = buildAnkiTsv(srs)
    if (!tsv) return
    const stamp = new Date().toISOString().slice(0, 10)
    triggerDownload(tsv, `janulus-anki-${stamp}.tsv`, 'text/tab-separated-values;charset=utf-8')
  }

  const handleImportBackup = async (ev) => {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const count = restoreBackupPayload(text)
      recordBackupAt()
      window.alert(`Backup restaurado (${count} secciones). La página se va a recargar.`)
      window.location.reload()
    } catch (err) {
      window.alert(err?.message || 'No se pudo importar el archivo.')
    }
  }

  const skylineData = useMemo(() => {
    const merged = mergeActivityWithFreezes(coachState?.activity, game?.frozenDays)
    return Object.entries(merged).map(([date, count]) => ({ date, count }))
  }, [coachState, game?.frozenDays])
  const total = phrases.length
  const groups = GROUPS.map((g) => ({
    ...g,
    items: phrases.filter((p) => getStatus(srs, phraseKey(p.text)) === g.id),
  }))
  const known = groups.find((g) => g.id === 'known').items.length
  const pct = total ? Math.round((known / total) * 100) : 0

  return (
    <section className="progress-view">
      <div className="progress-hero card beam-card glass-surface glass-hero glass-reveal">
        <span className="border-beam" aria-hidden="true" />
        <div className="progress-hero-main">
          <div className="coach-eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            <span>NIVEL {lvl.level} · {lvl.rank.toUpperCase()}</span>
          </div>
          <h2>Tu progreso en Janulus</h2>
          <p className="muted">
            <strong className="mono">{lvl.intoLevel}</strong>/{lvl.span} XP para subir a Nivel {lvl.level + 1} · Cola SRS unificada para matriz, workbook, oído, habla y vocabulario.
          </p>
          <div className="progress-track xp-hero-track">
            <div className="progress-fill combo-fill-goal" style={{ width: `${lvl.pct}%` }} />
          </div>
        </div>
        <div className="progress-circle" style={{ '--pct': `${pct}%` }}>
          <span className="ring-value">{pct}%</span>
          <span className="ring-label">preset {known}/{total}</span>
        </div>
      </div>

      <div className="stats-grid glass-reveal glass-reveal-d1">
        <div className="card glass-surface stat-card">
          <span className="stat-value accent-gold"><NumberTicker value={lvl.xp} /></span>
          <span className="stat-label">XP acumulados</span>
        </div>
        <div className="card glass-surface stat-card">
          <span className="stat-value"><NumberTicker value={streak} /></span>
          <span className="stat-label">días de racha</span>
        </div>
        <div className="card glass-surface stat-card">
          <span className="stat-value accent-green">
            {retention.retentionPct != null ? `${retention.retentionPct}%` : '—'}
          </span>
          <span className="stat-label">retención real ({retention.totalAttempts} rep.)</span>
        </div>
        <div className="card glass-surface stat-card">
          <span className="stat-value"><NumberTicker value={retention.matureCount} /></span>
          <span className="stat-label">ítems maduros (≥7 d)</span>
        </div>
      </div>

      <StrandsFlowChart strandsState={strandsState} />

      <div className="today-grid glass-reveal glass-reveal-d2">
        <div className="card glass-surface panel-card">
          <div className="panel-head">
            <div>
              <h3>Las 4 vías de Paul Nation</h3>
              <p className="muted small">Tiempo real activo por vía (objetivo: ~25% cada una).</p>
            </div>
            <div className="strand-head-right">
              <div className="filters" role="group" aria-label="Rango de tiempo">
                <button
                  type="button"
                  className={`pill ${strandScope === 'today' ? 'pill-active' : ''}`}
                  onClick={() => setStrandScope('today')}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  className={`pill ${strandScope === 'all' ? 'pill-active' : ''}`}
                  onClick={() => setStrandScope('all')}
                >
                  Total
                </button>
              </div>
              <span className="badge">
                {strandScope === 'today'
                  ? `${strands.formattedTotal} / ${totalDailyTargetMin} min`
                  : strands.formattedTotal}
              </span>
            </div>
          </div>
          <div className="strand-list">
            {strands.strands.map((s) => {
              const targetMin = dailyTargets[s.id]
              const goalPct = Math.min(100, Math.round((s.minutes / Math.max(1, targetMin)) * 100))
              const hitGoal = strandScope === 'today' && s.minutes >= targetMin
              return (
                <div className="strand-row" key={s.id}>
                  <div className="strand-head">
                    <strong>{s.label}</strong>
                    <span className="mono small">
                      {strandScope === 'today'
                        ? `${s.formattedTime} / ${targetMin} min${hitGoal ? ' ✓' : ` (${goalPct}%)`}`
                        : `${s.formattedTime} · ${s.pct}%`}
                    </span>
                  </div>
                  <div className="progress-track strand-track">
                    <div
                      className={`progress-fill quest-fill-${s.accent === 'violet' ? 'amber' : s.accent}`}
                      style={{ width: `${strandScope === 'today' ? goalPct : Math.min(100, s.pct)}%` }}
                    />
                    {strandScope === 'all' && (
                      <span className="strand-target" title="Objetivo 25%" aria-hidden="true" />
                    )}
                  </div>
                  <span className="muted small">{s.detail}</span>
                </div>
              )
            })}
          </div>
          {strands.totalSeconds === 0 ? (
            <div className="science-tip-box">
              Todavía no hay minutos medidos en {strandScope === 'today' ? 'hoy' : 'total'}. Empezá en <strong>Práctica</strong>, <strong>Oído</strong>, <strong>Habla</strong> o <strong>Estudio</strong> para registrar tiempo real.
            </div>
          ) : strands.weakest && (
            <div className="science-tip-box">
              <strong>Ajuste sugerido:</strong> Tu vía más baja es <strong>{strands.weakest.label}</strong> ({strands.weakest.formattedTime} · {strands.weakest.pct}%).{' '}
              {onNavigate && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => onNavigate(strands.weakest.tab)}
                >
                  {strands.weakest.cta} →
                </button>
              )}
            </div>
          )}
          <p className="muted small strand-note">
            Medición real por tiempo activo: pausa tras 90 s sin interacción (sigue corriendo si suena audio o voz). Excluye menús, Matriz y Docs.
          </p>
        </div>

        <div className="card panel-card">
          <div className="panel-head">
            <div>
              <h3>Diagnóstico CEFR y memoria</h3>
              <p className="muted small">Calibración real A1→C1 y detección de bloqueos (leeches).</p>
            </div>
            <span className="badge">{placement ? placement.recommended : 'Sin test'}</span>
          </div>

          <div className="diagnostic-summary">
            {placement ? (
              <p className="small">
                Último test: <strong>{placement.recommended}</strong> ({placement.totalCorrect}/{placement.totalItems} · {placement.pct}%).
              </p>
            ) : (
              <p className="muted small">
                Hacé el diagnóstico rápido (15 ítems, 3 min) para ubicarte en tu zona óptima de aprendizaje (i+1).
              </p>
            )}
            <button type="button" className="btn btn-primary btn-small" onClick={onOpenPlacement}>
              {placement ? 'Rehacer test CEFR' : 'Hacer test CEFR (3 min)'}
            </button>
          </div>

          <div className="diagnostic-summary">
            <p className="small">
              <strong>Ítems difíciles (≥3 fallos):</strong>{' '}
              <span className={retention.leechCount > 0 ? 'accent-gold' : 'accent-green'}>
                {retention.leechCount}
              </span>
            </p>
            {retention.leechCount > 0 && onOpenLeeches && (
              <button type="button" className="btn btn-ghost btn-small" onClick={onOpenLeeches}>
                Repasar difíciles ({retention.leechCount})
              </button>
            )}
          </div>

          <div className="science-pillars">
            {SCIENCE_PILLARS.map((p) => (
              <div className="pillar-row" key={p.id}>
                <strong>{p.name}</strong>
                <span className="muted small">{p.how} ({p.source})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card panel-card glass-surface">
        <div className="panel-head">
          <div>
            <h3>Logros editoriales</h3>
            <p className="muted small">Colección de sellos reales por constancia, práctica, oído, habla, estudio y experiencia.</p>
          </div>
          <span className="badge">{unlockedSet.size}/{ACHIEVEMENTS.length}</span>
        </div>
        <div className="filters ach-filters" role="group" aria-label="Categorías de logros">
          {ACHIEVEMENT_CATEGORIES.map((cat) => {
            const catItems =
              cat.id === 'all' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === cat.id)
            const catUnlocked = catItems.filter((a) => unlockedSet.has(a.id)).length
            return (
              <button
                key={cat.id}
                type="button"
                className={`pill ${achCategory === cat.id ? 'pill-active' : ''}`}
                aria-pressed={achCategory === cat.id}
                onClick={() => setAchCategory(cat.id)}
              >
                {cat.label} ({catUnlocked}/{catItems.length})
              </button>
            )
          })}
        </div>
        <div className="achievements-grid">
          {(achCategory === 'all'
            ? ACHIEVEMENTS
            : ACHIEVEMENTS.filter((a) => a.category === achCategory)
          ).map((ach) => {
            const on = unlockedSet.has(ach.id)
            const catLabel =
              ACHIEVEMENT_CATEGORIES.find((c) => c.id === ach.category)?.label || ''
            return (
              <div
                key={ach.id}
                className={`ach-card ach-${ach.accent} ${on ? 'ach-unlocked' : 'ach-locked'}`}
              >
                <span
                  className={`ach-seal ${String(ach.icon).length >= 2 ? 'ach-seal-sm' : ''}`}
                  aria-hidden="true"
                >
                  {ach.icon}
                </span>
                <div className="ach-body">
                  <div className="ach-title-row">
                    <strong>{ach.title}</strong>
                    {achCategory === 'all' && catLabel && (
                      <span className="ach-cat-tag">{catLabel}</span>
                    )}
                  </div>
                  <span className="muted small">{ach.desc}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <ContributionSkyline data={skylineData} defaultView="2d" />

      <div className="progress-bars">
        {KIND_ROWS.map((row) => {
          const info = summary.byKind[row.id]
          const rowPct = info.total ? Math.round((info.known / info.total) * 100) : 0
          return (
            <div className="bar-card card" key={row.id}>
              <span className="bar-value">{info.total}</span>
              <span className="bar-title">
                {row.label} · {info.due} vencidos
              </span>
              <div className="progress-track">
                <div className="progress-fill progress-fill-known" style={{ width: `${rowPct}%` }} />
              </div>
            </div>
          )
        })}
      </div>

      <div className="groups-grid">
        {groups.map((g) => (
          <div className="card group-card" key={g.id}>
            <h3 className={g.className}>
              {g.title} ({g.items.length})
            </h3>
            {g.items.length === 0 ? (
              <p className="muted small">
                {g.id === 'known'
                  ? 'Calificá frases como «Bien» o «Fácil» para verlas acá.'
                  : g.id === 'learning'
                    ? 'Las frases que marques «Otra vez» aparecen acá.'
                    : 'Todo practicado en el preset actual.'}
              </p>
            ) : (
              <ul className="phrase-list">
                {g.items.slice(0, 60).map((p) => {
                  const entry = srs[phraseKey(p.text)]
                  return (
                    <li key={p.text}>
                      <span className="li-en">{p.text}</span>
                      <span className="li-es">
                        {p.es}
                        {entry?.intervalDays > 0 ? ` · próx: ${formatInterval(entry.intervalDays)}` : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div className="card panel-card">
        <div className="panel-head">
          <div>
            <h3>Respaldo y exportación</h3>
            <p className="muted small">
              Blindá tu progreso local (SRS, racha, XP, misiones, borradores del workbook) o llevá tus tarjetas a Anki.
            </p>
          </div>
          <span className={`badge ${backupStatus.isStale ? 'accent-gold' : 'accent-green'}`}>
            {backupStatus.label}
          </span>
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-primary btn-small" onClick={handleExportBackup}>
            Descargar backup (.json)
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={handleSyncDb}>
            {dbStatus.connected ? 'Sincronizar SQLite' : 'Probar SQLite local'}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => fileRef.current?.click()}>
            Restaurar backup
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={handleExportAnki}
            disabled={summary.total === 0}
          >
            Exportar a Anki (.tsv)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImportBackup}
          />
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>
          {syncMsg ||
            (dbStatus.connected
              ? 'Base local Blood + bsqlite conectada (data/janulus.sqlite).'
              : 'Base local opcional offline — tus datos siguen seguros en este navegador.')}
        </p>
      </div>

      <div className="danger-zone">
        <button type="button" className="btn btn-ghost btn-danger" onClick={onResetProgress}>
          Reiniciar todo el progreso SRS
        </button>
      </div>
    </section>
  )
}
