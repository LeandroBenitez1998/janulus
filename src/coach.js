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
    activity: {}, // { 'YYYY-MM-DD': number }
    doneBlocks: {}, // { 'YYYY-MM-DD': ['srs', 'base', 'listen', 'speak'] }
    lastBriefing: null, // { day, text, model }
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

export function computeStreak(activity = {}, now = new Date()) {
  let streak = 0
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  // If today has 0 reps yet, still count consecutive streak ending yesterday.
  if (!Number(activity[todayKey(cursor)] || 0)) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (Number(activity[todayKey(cursor)] || 0) > 0) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
    if (streak > 3650) break
  }
  return streak
}

export function getLastSevenDays(activity = {}, now = new Date()) {
  const labels = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
  const out = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const key = todayKey(d)
    const count = Number(activity[key] || 0)
    const level = count === 0 ? 0 : count < 5 ? 1 : count < 12 ? 2 : count < 20 ? 3 : 4
    out.push({ key, label: labels[d.getDay()], count, level, isToday: i === 0 })
  }
  return out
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
  const doneSet = new Set(coachState?.doneBlocks?.[day] || [])
  const summary = getSrsSummary(srs, now.getTime())
  const due = getDueItems(srs, null, now.getTime())
  const levelInfo = curriculum?.levels?.[activeLevel]
  const topicIds = levelInfo?.topicIds || []
  const currentTopic =
    (lastTopicId && curriculum?.topics?.[lastTopicId]?.level === activeLevel
      ? curriculum.topics[lastTopicId]
      : curriculum?.topics?.[topicIds[0]]) || null
  const recentError = errorLog[0] || null

  const mode = SESSION_MODES[coachState?.sessionMode] || SESSION_MODES.deep
  const blocks = [
    {
      id: 'srs',
      step: '01',
      minutes: mode.mins[0],
      title: due.length > 0 ? `Repasar ${due.length} vencidos` : 'Calentamiento de matriz',
      reason:
        due.length > 0
          ? 'Atacá primero lo que está por vencerse en modo ES → EN activo.'
          : mode.id === 'immersion'
            ? '20 min de Práctica ES → EN + Hueco en voz alta (+, − y ?).'
            : mode.id === 'deep'
              ? '12 min de Práctica ES → EN en voz alta sin mirar el inglés.'
              : 'No tenés vencidos hoy: reforzá 5 frases en voz alta en +, − y ?.',
      cta: due.length > 0 ? 'Ir a vencidos' : 'Abrir Práctica',
      action: { type: 'practice' },
      accent: 'sky',
      done: doneSet.has('srs'),
    },
    {
      id: 'base',
      step: '02',
      minutes: mode.mins[1],
      title: currentTopic ? `${currentTopic.id} · ${currentTopic.title}` : `Base ${activeLevel}`,
      reason:
        mode.id === 'immersion'
          ? 'Gramática + Workbook + 2 matrices del Excel IELTS/C1 con frases propias.'
          : mode.id === 'deep'
            ? 'Leé la ficha corta, completá 8–10 ítems del workbook y sumá 3 chunks al SRS.'
            : 'Leé la ficha corta de gramática y completá 3–5 ítems del workbook.',
      cta: 'Abrir Estudio',
      action: { type: 'study', topicId: currentTopic?.id || '' },
      accent: 'amber',
      done: doneSet.has('base'),
    },
    {
      id: 'listen',
      step: '03',
      minutes: mode.mins[2],
      title: mode.id === 'express' ? 'Oído: dictado + shadowing' : 'Oído + input nativo real',
      reason:
        mode.id === 'immersion'
          ? '10 min de dictado/shadowing + 25 min de podcast/YouTube nativo (subs solo EN).'
          : mode.id === 'deep'
            ? '5 dictados + 10 min de video/podcast real con subtítulos en inglés.'
            : summary.byKind.listening.due > 0
              ? `Tenés ${summary.byKind.listening.due} frase(s) de oído para consolidar.`
              : 'Entrená connected speech escuchando 3 frases sin leer primero.',
      cta: 'Abrir Oído',
      action: { type: 'listening' },
      accent: 'green',
      done: doneSet.has('listen'),
    },
    {
      id: 'speak',
      step: '04',
      minutes: mode.mins[3],
      title: recentError ? 'Habla: corregí tu patrón débil' : 'Habla: roleplay o retelling',
      reason:
        mode.id === 'immersion'
          ? 'Roleplay + resumir 1 historia de memoria + nota de voz de 3 min (o charla con nativo).'
          : recentError?.better
            ? `Foco hoy: "${recentError.better}" (${recentError.whyEs || 'error reciente'}).`
            : 'Usá 3 patrones de la matriz en una escena corta o resumí una historia.',
      cta: 'Abrir Habla',
      action: { type: 'speaking' },
      accent: 'violet',
      done: doneSet.has('speak'),
    },
  ]

  const totalMinutes = blocks.reduce((acc, b) => acc + b.minutes, 0)
  const completedCount = blocks.filter((b) => b.done).length
  const todayReps = Number(coachState?.activity?.[day] || 0)
  const goal = Number(mode.goal || coachState?.dailyGoal || DAILY_GOAL)

  return {
    day,
    sessionMode: mode.id,
    sessionNote: mode.note,
    blocks,
    totalMinutes,
    completedCount,
    todayReps,
    goal,
    goalPct: Math.min(100, Math.round((todayReps / Math.max(1, goal)) * 100)),
    streak: computeStreak(coachState?.activity, now),
    week: getLastSevenDays(coachState?.activity, now),
    dueTotal: summary.dueTotal,
    knownTotal: summary.knownTotal,
    recentError,
    currentTopic,
  }
}

export function getLocalBriefing(plan) {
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
