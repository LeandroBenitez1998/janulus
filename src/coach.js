import { invokeJsonSync } from './engine.js'
import { chatOllama, loadOllamaModel, loadOllamaUrl } from './ollama.js'
import { getDueItems, getSrsSummary } from './srs.js'

export const COACH_KEY = 'janulus.coach.v1'
export const DAILY_GOAL = 15

export const SESSION_MODES = {
  express: { id: 'express', label: '18 min', goal: 15, mins: [4, 5, 4, 5], note: 'Mínimo efectivo para no cortar la racha.' },
  deep: { id: 'deep', label: '60 min', goal: 35, mins: [12, 18, 15, 15], note: 'Sesión diaria sólida: 4 vías equilibradas + audio nativo.' },
  immersion: { id: 'immersion', label: '120 min', goal: 60, mins: [20, 35, 35, 30], note: 'Ritmo acelerado: incluye 30 min de input nativo real y speaking.' },
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function emptyState() {
  return {
    dailyGoal: DAILY_GOAL,
    sessionMode: 'deep',
    activity: {},
    doneBlocks: {},
    lastBriefing: null,
  }
}

function activityToList(activity = {}) {
  return Object.entries(activity || {})
    .filter(([day, count]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number(count) > 0)
    .map(([day, count]) => ({ day, count: Math.floor(Number(count)) }))
}

function basePlanInput() {
  return {
    day: '',
    active_level: 'A1',
    session_mode: 'deep',
    daily_goal: DAILY_GOAL,
    activity: [],
    done_blocks: [],
    due_total: 0,
    listening_due: 0,
    known_total: 0,
    has_topic: false,
    current_topic: { id: '', title: '' },
    has_error: false,
    recent_error: { better: '', why_es: '' },
  }
}

export function loadCoachState() {
  try {
    const raw = localStorage.getItem(COACH_KEY)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return emptyState()
    return {
      ...emptyState(),
      ...parsed,
      activity: parsed.activity && typeof parsed.activity === 'object' ? parsed.activity : {},
      doneBlocks: parsed.doneBlocks && typeof parsed.doneBlocks === 'object' ? parsed.doneBlocks : {},
    }
  } catch {
    return emptyState()
  }
}

export function saveCoachState(state) {
  try {
    localStorage.setItem(COACH_KEY, JSON.stringify(state))
  } catch {
    /* almacenamiento no disponible */
  }
}

export function recordDailyActivity(state, amount = 1, now = new Date()) {
  const key = todayKey(now)
  const prevCount = Number(state.activity?.[key] || 0)
  return {
    ...state,
    activity: {
      ...(state.activity || {}),
      [key]: prevCount + amount,
    },
  }
}

export function toggleBlockDone(state, blockId, now = new Date()) {
  const key = todayKey(now)
  const list = Array.isArray(state.doneBlocks?.[key]) ? state.doneBlocks[key] : []
  const exists = list.includes(blockId)
  const nextList = exists ? list.filter((id) => id !== blockId) : [...list, blockId]
  return {
    ...state,
    doneBlocks: {
      ...(state.doneBlocks || {}),
      [key]: nextList,
    },
  }
}

/** Streak computation delegated to Blood/WASM (exact Gregorian civil day math). */
export function computeStreak(activity = {}, now = new Date()) {
  const res = invokeJsonSync('janulus_coach', {
    op: 'streak',
    day: todayKey(now),
    activity: activityToList(activity),
    plan: basePlanInput(),
  })
  return res.streak
}

export function getLastSevenDays(activity = {}, now = new Date()) {
  const res = invokeJsonSync('janulus_coach', {
    op: 'week',
    day: todayKey(now),
    activity: activityToList(activity),
    plan: basePlanInput(),
  })
  return res.week.map((slot) => ({
    key: slot.key,
    label: slot.label,
    count: slot.count,
    level: slot.level,
    isToday: slot.is_today,
  }))
}

export function buildDailyPlan({
  activeLevel,
  curriculum,
  lastTopicId,
  srs,
  errorLog = [],
  coachState,
  now = new Date(),
}) {
  const day = todayKey(now)
  const summary = getSrsSummary(srs, now.getTime())
  const due = getDueItems(srs, null, now.getTime())
  const levelInfo = curriculum?.levels?.[activeLevel]
  const topicIds = levelInfo?.topicIds || []
  const currentTopic =
    (lastTopicId && curriculum?.topics?.[lastTopicId]?.level === activeLevel
      ? curriculum.topics[lastTopicId]
      : curriculum?.topics?.[topicIds[0]]) || null
  const recentError = errorLog[0] || null

  const out = invokeJsonSync('janulus_coach', {
    op: 'plan',
    day,
    activity: [],
    plan: {
      day,
      active_level: String(activeLevel || 'A1'),
      session_mode: String(coachState?.sessionMode || 'deep'),
      daily_goal: Number(coachState?.dailyGoal || DAILY_GOAL),
      activity: activityToList(coachState?.activity),
      done_blocks: Array.isArray(coachState?.doneBlocks?.[day]) ? coachState.doneBlocks[day] : [],
      due_total: due.length,
      listening_due: summary.byKind.listening.due,
      known_total: summary.knownTotal,
      has_topic: Boolean(currentTopic),
      current_topic: {
        id: String(currentTopic?.id || ''),
        title: String(currentTopic?.title || ''),
      },
      has_error: Boolean(recentError),
      recent_error: {
        better: String(recentError?.better || ''),
        why_es: String(recentError?.whyEs || ''),
      },
    },
  })

  return {
    day: out.day,
    sessionMode: out.session_mode,
    sessionNote: out.session_note,
    blocks: out.blocks.map((b) => ({
      id: b.id,
      step: b.step,
      minutes: b.minutes,
      title: b.title,
      reason: b.reason,
      cta: b.cta,
      action: b.action.topic_id
        ? { type: b.action.kind, topicId: b.action.topic_id }
        : { type: b.action.kind },
      accent: b.accent,
      done: b.done,
    })),
    totalMinutes: out.total_minutes,
    completedCount: out.completed_count,
    todayReps: out.today_reps,
    goal: out.goal,
    goalPct: out.goal_pct,
    streak: out.streak,
    week: out.week.map((slot) => ({
      key: slot.key,
      label: slot.label,
      count: slot.count,
      level: slot.level,
      isToday: slot.is_today,
    })),
    dueTotal: out.due_total,
    knownTotal: out.known_total,
    recentError,
    currentTopic,
    briefing: out.briefing,
  }
}

export function getLocalBriefing(plan) {
  if (plan?.briefing) return plan.briefing
  if (plan.completedCount === plan.blocks.length) {
    return `Sesión completada. Sumaste ${plan.todayReps} acciones hoy${plan.streak > 1 ? ` y llevás ${plan.streak} días seguidos` : ''}. Cerrá descansando o repasá 1 historia más.`
  }
  if (plan.dueTotal > 0) {
    return `Tenés ${plan.dueTotal} repaso(s) vencido(s) y ${plan.totalMinutes} min por delante. Arrancá por el bloque 01 para liberar la cola antes de aprender algo nuevo.`
  }
  if (plan.recentError?.better) {
    return `Tu cola SRS está al día. Hoy conviene reforzar "${plan.recentError.better}" en Estudio y usarlo en voz alta en Habla.`
  }
  return `Todo listo para ${plan.totalMinutes} min enfocados. Cambiá una sola pieza por vez en la matriz y decila en voz alta hasta que salga sin traducir.`
}

export async function askOllamaBriefing(plan, activeLevel) {
  const url = loadOllamaUrl()
  const model = loadOllamaModel() || 'qwen3.5:0.8b'
  const system =
    'Sos un entrenador de inglés conciso y motivador. Respondé en español neutro en exactamente 2 frases cortas, sin emojis ni markdown.'
  const user = [
    `Nivel activo: ${activeLevel}.`,
    `Racha: ${plan.streak} días. Acciones hoy: ${plan.todayReps}/${plan.goal}.`,
    `SRS vencidos: ${plan.dueTotal}. Ítems aprendidos: ${plan.knownTotal}.`,
    plan.recentError?.better ? `Último ajuste detectado: ${plan.recentError.better}.` : '',
    `Dame un mensaje concreto para arrancar la sesión de ${plan.totalMinutes} minutos.`,
  ]
    .filter(Boolean)
    .join(' ')

  const reply = await chatOllama({
    baseUrl: url,
    model,
    system,
    messages: [{ role: 'user', content: user }],
    temperature: 0.5,
  })
  return { text: reply.trim(), model, day: plan.day }
}
