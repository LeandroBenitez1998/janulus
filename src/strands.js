import { todayKey } from './coach.js'

export const STRANDS_KEY = 'janulus.strands.v1'
export const IDLE_TIMEOUT_MS = 90 * 1000
export const MAX_TICK_SECONDS = 30
export const STRAND_IDS = ['input', 'output', 'focus', 'fluency']

const EMPTY_BUCKETS = () => ({ input: 0, output: 0, focus: 0, fluency: 0 })

export function createEmptyStrandsState() {
  return {
    version: 1,
    seconds: EMPTY_BUCKETS(),
    daily: {},
    updatedAt: 0,
  }
}

export function normalizeStrandsState(raw) {
  const base = createEmptyStrandsState()
  if (!raw || typeof raw !== 'object') return base
  const nextSeconds = EMPTY_BUCKETS()
  for (const id of STRAND_IDS) {
    const v = Number(raw.seconds?.[id] || 0)
    nextSeconds[id] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0
  }
  const nextDaily = {}
  if (raw.daily && typeof raw.daily === 'object') {
    for (const [day, entry] of Object.entries(raw.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !entry || typeof entry !== 'object') continue
      const bucket = EMPTY_BUCKETS()
      let hasAny = false
      for (const id of STRAND_IDS) {
        const v = Number(entry[id] || 0)
        bucket[id] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0
        if (bucket[id] > 0) hasAny = true
      }
      if (hasAny) nextDaily[day] = bucket
    }
  }
  return {
    version: 1,
    seconds: nextSeconds,
    daily: nextDaily,
    updatedAt: Number(raw.updatedAt || 0) || 0,
  }
}

export function loadStrandsState() {
  try {
    const raw = localStorage.getItem(STRANDS_KEY)
    if (!raw) return createEmptyStrandsState()
    return normalizeStrandsState(JSON.parse(raw))
  } catch {
    return createEmptyStrandsState()
  }
}

export function saveStrandsState(state) {
  try {
    localStorage.setItem(STRANDS_KEY, JSON.stringify(state))
  } catch {
    /* localStorage unavailable */
  }
}

/**
 * Maps the learner's current view and sub-mode directly to one of Paul Nation's
 * Four Strands (or null for menus, docs, matrix editing, and progress views).
 */
export function resolveActiveStrand({
  tab = '',
  practiceMode = 'recall',
  listeningMode = 'dictation',
  speakingMode = 'roleplay',
  studySubtab = 'workbook',
  examActivity = null,
} = {}) {
  if (tab === 'practice') {
    if (practiceMode === 'recall') return 'output'
    if (practiceMode === 'cloze') return 'focus'
    if (practiceMode === 'read') return 'fluency'
    return 'output'
  }
  if (tab === 'listening') {
    if (listeningMode === 'shadowing') return 'fluency'
    if (listeningMode === 'dictation' || listeningMode === 'ielts-audio' || listeningMode === 'clips') {
      return 'input'
    }
    return 'input'
  }
  if (tab === 'speaking') {
    if (speakingMode === 'ielts-models') return 'input'
    if (speakingMode === 'errors') return 'focus'
    if (speakingMode === 'roleplay' || speakingMode === 'retell') return 'output'
    return 'output'
  }
  if (tab === 'study') {
    if (studySubtab === 'workbook' || studySubtab === 'grammar' || studySubtab === 'vocab' || studySubtab === 'ielts') {
      return 'focus'
    }
    return 'focus'
  }
  if (tab === 'exams') {
    if (!examActivity) return null
    if (examActivity === 'listening' || examActivity === 'reading') return 'input'
    if (examActivity === 'writing' || examActivity === 'speaking') return 'output'
    if (examActivity === 'stage') return 'output'
    return null
  }
  // today, matrix, progress, docs are planning/meta views, not active L2 study time
  return null
}

/** Adds bounded real elapsed seconds to the given strand and day bucket. */
export function addStrandSeconds(state, strand, deltaSeconds, day = todayKey(), nowMs = Date.now()) {
  const base = normalizeStrandsState(state)
  if (!STRAND_IDS.includes(strand)) return base
  const clamped = Math.min(MAX_TICK_SECONDS, Math.floor(Number(deltaSeconds) || 0))
  if (clamped <= 0) return base

  const prevDay = base.daily[day] || EMPTY_BUCKETS()
  return {
    version: 1,
    seconds: {
      ...base.seconds,
      [strand]: base.seconds[strand] + clamped,
    },
    daily: {
      ...base.daily,
      [day]: {
        ...prevDay,
        [strand]: prevDay[strand] + clamped,
      },
    },
    updatedAt: nowMs,
  }
}

/** Largest-remainder percentage split so non-zero totals always sum to 100%. */
export function computePercentages(counts) {
  const values = STRAND_IDS.map((id) => Math.max(0, Number(counts[id] || 0)))
  const total = values.reduce((a, b) => a + b, 0)
  if (total <= 0) return { input: 0, output: 0, focus: 0, fluency: 0 }

  const exact = values.map((v) => (v / total) * 100)
  const floors = exact.map((e) => Math.floor(e))
  let remainder = 100 - floors.reduce((a, b) => a + b, 0)

  const order = exact
    .map((e, idx) => ({ idx, frac: e - floors[idx] }))
    .sort((a, b) => b.frac - a.frac)

  for (let i = 0; i < order.length && remainder > 0; i += 1) {
    floors[order[i].idx] += 1
    remainder -= 1
  }

  return {
    input: floors[0],
    output: floors[1],
    focus: floors[2],
    fluency: floors[3],
  }
}

export function formatStrandDuration(seconds = 0) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  if (total === 0) return '0 min'
  if (total < 60) return `${total} s`
  const mins = Math.floor(total / 60)
  if (mins < 60) return `${mins} min`
  const hours = Math.floor(mins / 60)
  const remMins = mins % 60
  return remMins > 0 ? `${hours} h ${String(remMins).padStart(2, '0')} min` : `${hours} h`
}

const STRAND_META = [
  {
    id: 'input',
    label: 'Input comprensible',
    detail: 'Oído, clips, IELTS Audio, Modelos y Reading',
    accent: 'green',
    tab: 'listening',
    cta: 'Ir a Oído',
  },
  {
    id: 'output',
    label: 'Output / Producción',
    detail: 'Habla, Writing y Práctica ES → EN',
    accent: 'violet',
    tab: 'speaking',
    cta: 'Ir a Habla',
  },
  {
    id: 'focus',
    label: 'Foco en la forma',
    detail: 'Gramática, Workbook, Vocab, Hueco y Mis errores',
    accent: 'amber',
    tab: 'study',
    cta: 'Ir a Estudio',
  },
  {
    id: 'fluency',
    label: 'Fluidez y velocidad',
    detail: 'Leer / Shadowing en voz alta y drill de Oído',
    accent: 'sky',
    tab: 'practice',
    cta: 'Ir a Práctica',
  },
]

/**
 * Computes Paul Nation's Four Strands balance strictly from real active seconds.
 * scope: 'all' (total accumulated) or 'today' (current calendar day).
 */
export function computeFourStrandsFromTime(state, { scope = 'all', day = todayKey() } = {}) {
  const safe = normalizeStrandsState(state)
  const buckets = scope === 'today' ? (safe.daily[day] || EMPTY_BUCKETS()) : safe.seconds
  const totalSeconds = STRAND_IDS.reduce((sum, id) => sum + buckets[id], 0)
  const pcts = computePercentages(buckets)

  const strands = STRAND_META.map((m) => ({
    ...m,
    seconds: buckets[m.id],
    minutes: Math.round((buckets[m.id] / 60) * 10) / 10,
    formattedTime: formatStrandDuration(buckets[m.id]),
    pct: pcts[m.id],
  }))

  const weakest = [...strands].sort((a, b) => a.seconds - b.seconds || a.pct - b.pct)[0]
  return {
    scope,
    isRealTime: true,
    totalSeconds,
    totalMinutes: Math.round((totalSeconds / 60) * 10) / 10,
    formattedTotal: formatStrandDuration(totalSeconds),
    strands,
    weakest,
  }
}
