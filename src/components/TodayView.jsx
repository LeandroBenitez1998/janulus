import { useMemo, useState } from 'react'
import { askOllamaBriefing, buildDailyPlan, getLocalBriefing, SESSION_MODES } from '../coach.js'
import { loadErrorLog } from '../ollama.js'
import { computeTopicMastery } from '../science.js'
import { computeFourStrandsFromTime, getStrandDailyTargets } from '../strands.js'
import { formatInterval } from '../srs.js'
import '../GlassDashboard.css'
import DailyQuestsCard from './DailyQuestsCard.jsx'
import NumberTicker from './NumberTicker.jsx'
import SpotlightCard from './SpotlightCard.jsx'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1']

const LEVEL_META = {
  A1: 'Bases sólidas, presente y primeras frases sin traducir.',
  A2: 'Pasado, futuro y escenas reales del día a día.',
  B1: 'Presente perfecto, modales y fluidez conectada.',
  B2: 'Condicionales, voz pasiva y argumentación natural.',
  C1: 'Precisión formal, matices e hipótesis avanzadas.',
}

const KIND_LABEL = {
  phrase: 'Frase',
  wb: 'Workbook',
  vocab: 'Vocabulario',
  listening: 'Oído',
  speaking: 'Habla',
}

export default function TodayView({
  curriculum,
  activeLevel,
  onSelectLevel,
  lastTopicId,
  srs,
  dueItems,
  coachState,
  game,
  strandsState,
  streak,
  placement,
  onToggleBlock,
  onChangeSessionMode,
  onClaimQuest,
  onClaimChest,
  onSaveBriefing,
  onNavigate,
  onOpenReviewQueue,
  onOpenPlacement,
  onOpenStudy,
  onOpenPractice,
  onOpenListening,
  onOpenSpeaking,
}) {
  const [askingCoach, setAskingCoach] = useState(false)
  const [coachErr, setCoachErr] = useState(null)
  const errorLog = useMemo(() => loadErrorLog(), [])

  const plan = useMemo(
    () =>
      buildDailyPlan({
        activeLevel,
        curriculum,
        lastTopicId,
        srs,
        errorLog,
        coachState,
      }),
    [activeLevel, curriculum, lastTopicId, srs, errorLog, coachState],
  )

  const localBriefing = useMemo(() => getLocalBriefing(plan), [plan])
  const strands = useMemo(
    () => computeFourStrandsFromTime(strandsState, { scope: 'today' }),
    [strandsState],
  )
  const strandTargets = useMemo(
    () => getStrandDailyTargets(coachState?.sessionMode || 'deep'),
    [coachState?.sessionMode],
  )
  const aiBriefing =
    coachState?.lastBriefing?.day === plan.day ? coachState.lastBriefing : null

  const levelInfo = curriculum?.levels?.[activeLevel]
  const topicIds = levelInfo?.topicIds || []
  const totalExercises = topicIds.reduce(
    (acc, id) => acc + (curriculum?.topics?.[id]?.exerciseCount || 0),
    0,
  )

  const runAction = (action) => {
    if (action.type === 'practice') {
      if (plan.dueTotal > 0 && onOpenReviewQueue) onOpenReviewQueue()
      else onOpenPractice()
    } else if (action.type === 'listening') onOpenListening()
    else if (action.type === 'speaking') onOpenSpeaking()
    else if (action.type === 'study') onOpenStudy(action.topicId || topicIds[0])
  }

  const handleAskAi = async () => {
    setAskingCoach(true)
    setCoachErr(null)
    try {
      const reply = await askOllamaBriefing(plan, activeLevel)
      if (reply.text) onSaveBriefing(reply)
    } catch {
      setCoachErr('Ollama no respondió: mostrándote el briefing local.')
    } finally {
      setAskingCoach(false)
    }
  }

  return (
    <section className="today">
      <div className="coach-hero card beam-card glass-surface glass-hero glass-reveal">
        <span className="border-beam" aria-hidden="true" />
        <div className="coach-hero-left">
          <div className="coach-eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            <span>COACH DIARIO · {plan.totalMinutes} MIN</span>
            <span className="streak-pill shiny-pill">
              {(streak ?? plan.streak) > 0
                ? `${streak ?? plan.streak} día${(streak ?? plan.streak) === 1 ? '' : 's'} de racha`
                : 'Empezá tu racha hoy'}
            </span>
          </div>

          <h2>
            {plan.completedCount === plan.blocks.length
              ? 'Sesión del día cumplida.'
              : `Tu plan de hoy en ${activeLevel}.`}
          </h2>

          <p className="coach-briefing">
            {aiBriefing?.text || localBriefing}
            {aiBriefing?.model && (
              <span className="muted mono small"> · {aiBriefing.model}</span>
            )}
          </p>

          {coachErr && <p className="muted small">{coachErr}</p>}

          <div className="coach-hero-controls">
            <div className="level-pills" role="group" aria-label="Nivel activo">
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
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={handleAskAi}
              disabled={askingCoach}
            >
              {askingCoach ? 'Pensando…' : 'Tip IA (Ollama)'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={onOpenPlacement}
            >
              {placement ? `Nivel ${placement.recommended} · Re-evaluar` : 'Test de nivel CEFR'}
            </button>
          </div>
          <p className="muted small">
            {LEVEL_META[activeLevel]}
            {strands.totalSeconds > 0 && (
              <>
                {' · '}
                Vía a reforzar:{' '}
                <button
                  type="button"
                  className="link-btn small"
                  onClick={() => onNavigate?.(strands.weakest.tab)}
                >
                  <strong>{strands.weakest.label}</strong> ({strands.weakest.formattedTime} / {strandTargets[strands.weakest.id]}m) →
                </button>
              </>
            )}
          </p>
        </div>

        <div className="coach-hero-right">
          <div className="daily-ring" style={{ '--pct': `${plan.goalPct}%` }}>
            <span className="daily-ring-val">
              <NumberTicker value={plan.todayReps} />
            </span>
            <span className="daily-ring-lbl">/{plan.goal} hoy</span>
          </div>

          <div className="week-strip" aria-label="Actividad de los últimos 7 días">
            {plan.week.map((day) => (
              <div className="week-day" key={day.key} title={`${day.key}: ${day.count} acciones`}>
                <span className={`heat-box heat-${day.level} ${day.isToday ? 'heat-today' : ''}`} />
                <span className={`week-lbl ${day.isToday ? 'week-lbl-today' : ''}`}>{day.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="today-goals-strip glass-reveal glass-reveal-d1" aria-label="Metas diarias por vía">
        {strands.strands.map((s) => {
          const targetMin = strandTargets[s.id]
          const goalPct = Math.min(100, Math.round((s.minutes / Math.max(1, targetMin)) * 100))
          const done = s.minutes >= targetMin
          return (
            <button
              key={s.id}
              type="button"
              className="card glass-surface today-goal-tile"
              style={{ textAlign: 'left', cursor: 'pointer' }}
              onClick={() => onNavigate?.(s.tab)}
            >
              <div className="today-goal-top">
                <span className="today-goal-name">{s.label.split(' ')[0]}</span>
                <span className={`today-goal-val ${done ? 'today-goal-done' : ''}`}>
                  {s.formattedTime} / {targetMin}m{done ? ' ✓' : ''}
                </span>
              </div>
              <div className="today-goal-track">
                <div className={`today-goal-fill accent-${s.accent}`} style={{ width: `${goalPct}%` }} />
              </div>
            </button>
          )
        })}
      </div>

      <div className="coach-section-head">
        <div className="coach-head-left">
          <h3>Sesión guiada</h3>
          <div className="filters session-mode-pills" role="group" aria-label="Duración de sesión diaria">
            {Object.values(SESSION_MODES).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`pill ${plan.sessionMode === m.id ? 'pill-active' : ''}`}
                onClick={() => onChangeSessionMode?.(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <span className="mono muted small">
          {plan.completedCount}/{plan.blocks.length} bloques · {plan.totalMinutes} min
        </span>
      </div>

      <div className="plan-grid">
        {plan.blocks.map((block) => {
          const spotMap = {
            sky: 'rgba(20, 91, 122, 0.12)',
            amber: 'rgba(184, 61, 34, 0.12)',
            green: 'rgba(28, 107, 75, 0.12)',
            violet: 'rgba(90, 60, 135, 0.12)',
          }
          return (
            <SpotlightCard
              as="article"
              key={block.id}
              spotlightColor={spotMap[block.accent] || spotMap.sky}
              className={`card glass-surface plan-card plan-accent-${block.accent} ${block.done ? 'plan-done' : ''}`}
            >
              <div className="plan-card-top">
                <div className="plan-step-row">
                  <span className={`plan-step step-${block.accent}`}>{block.step}</span>
                  <span className="muted mono small">{block.minutes} min</span>
                </div>
                <button
                  type="button"
                  className={`check-pill ${block.done ? 'check-pill-on' : ''}`}
                  onClick={() => onToggleBlock(block.id)}
                  aria-label={block.done ? 'Desmarcar bloque' : 'Marcar bloque como listo'}
                >
                  {block.done ? '✓ Listo' : 'Marcar'}
                </button>
              </div>

              <h4>{block.title}</h4>
              <p className="muted small plan-reason">{block.reason}</p>

              <button
                type="button"
                className={`btn btn-small ${block.done ? 'btn-ghost' : 'btn-primary'}`}
                onClick={() => runAction(block.action)}
              >
                {block.cta} →
              </button>
            </SpotlightCard>
          )
        })}
      </div>

      <DailyQuestsCard
        game={game}
        onClaimQuest={onClaimQuest}
        onClaimChest={onClaimChest}
        onNavigate={onNavigate}
      />

      <div className="stats-grid">
        <div className="card stat-card">
          <span className="stat-value accent-gold">
            <NumberTicker value={plan.dueTotal} />
          </span>
          <span className="stat-label">repasos SRS vencidos</span>
        </div>
        <div className="card stat-card">
          <span className="stat-value accent-green">
            <NumberTicker value={plan.knownTotal} />
          </span>
          <span className="stat-label">ítems consolidados</span>
        </div>
        <div className="card stat-card">
          <span className="stat-value">
            <NumberTicker value={topicIds.length} />
          </span>
          <span className="stat-label">temas en {activeLevel}</span>
        </div>
        <div className="card stat-card">
          <span className="stat-value">
            <NumberTicker value={totalExercises} />
          </span>
          <span className="stat-label">ejercicios en {activeLevel}</span>
        </div>
      </div>

      <div className="today-grid">
        <div className="card panel-card">
          <div className="panel-head">
            <h3>Cola SRS vencida</h3>
            <span className="badge">{dueItems.length}</span>
          </div>
          {dueItems.length === 0 ? (
            <p className="muted small">
              Estás al día. Practicá frases, completá ejercicios del workbook o sumá vocabulario para alimentar tu cola.
            </p>
          ) : (
            <ul className="due-list">
              {dueItems.slice(0, 8).map((item) => (
                <li key={item.key} className="due-row">
                  <div className="due-main">
                    <span className={`kind-chip kind-${item.kind}`}>{KIND_LABEL[item.kind] || item.kind}</span>
                    <span className="due-text">
                      {item.meta?.text || item.meta?.term || item.meta?.prompt || item.key}
                    </span>
                  </div>
                  <span className="muted mono small">{formatInterval(item.intervalDays)}</span>
                </li>
              ))}
            </ul>
          )}
          {plan.dueTotal > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => (onOpenReviewQueue ? onOpenReviewQueue() : onOpenPractice())}
            >
              Iniciar repaso activo ({plan.dueTotal})
            </button>
          )}
        </div>

        <div className="card panel-card">
          <div className="panel-head">
            <h3>Mapa de {activeLevel}</h3>
            <span className="badge">{topicIds.length} temas</span>
          </div>
          {!curriculum ? (
            <p className="muted small">Cargando currículum A1→C1…</p>
          ) : (
            <ul className="topic-quick-list">
              {topicIds.map((tid) => {
                const t = curriculum.topics[tid]
                const isCurrent = plan.currentTopic?.id === tid
                const mastery = computeTopicMastery(tid, srs)
                return (
                  <li key={tid}>
                    <button
                      type="button"
                      className={`topic-quick-btn ${isCurrent ? 'topic-quick-active' : ''}`}
                      onClick={() => onOpenStudy(tid)}
                    >
                      <span className="mono topic-id-tag">{t.id}</span>
                      <span className="topic-quick-title">{t.title}</span>
                      <span className="muted mono small">
                        {mastery.seen > 0 ? `${mastery.pct}% · ` : ''}{t.exerciseCount} ej
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
