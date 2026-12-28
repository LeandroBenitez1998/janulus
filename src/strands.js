import { todayKey } from './coach.js'
import { invokeJsonSync } from './engine.js'

export const STRANDS_KEY = 'janulus.strands.v1'
export const IDLE_TIMEOUT_MS = 90 * 1000
export const MAX_TICK_SECONDS = 30
export const STRAND_IDS = ['input', 'output', 'focus', 'fluency']

/** Daily minute targets per Paul Nation strand aligned to the active session mode. */
export const STRAND_DAILY_TARGETS = {
  express: { input: 5, output: 5, focus: 4, fluency: 4 },
  deep: { input: 15, output: 15, focus: 15, fluency: 15 },
  immersion: { input: 35, output: 30, focus: 30, fluency: 25 },
}

export function getStrandDailyTargets(sessionMode = 'deep') {
  return STRAND_DAILY_TARGETS[sessionMode] || STRAND_DAILY_TARGETS.deep
}

const EMPTY_BUCKETS = () => ({ input: 0, output: 0, focus: 0, fluency: 0 })

function safeBucket(entry) {
  const out = EMPTY_BUCKETS()
  for (const id of STRAND_IDS) {
    const v = Number(entry?.[id] || 0)
    out[id] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0
  }
  return out
}

function toBloodState(raw) {
  const daily = []
  if (raw && typeof raw === 'object' && raw.daily && typeof raw.daily === 'object') {
    for (const [day, entry] of Object.entries(raw.daily)) {
      if (entry && typeof entry === 'object') {
        daily.push({ day, buckets: safeBucket(entry) })
      }
    }
  }
  return {
    version: 1,
    seconds: safeBucket(raw?.seconds),
    daily,
    updated_at: Number(raw?.updatedAt || 0) || 0,
  }
}

function fromBloodState(bs) {
  const daily = {}
  for (const row of bs.daily || []) {
    daily[row.day] = row.buckets
  }
  return {
    version: 1,
    seconds: bs.seconds,
    daily,
    updatedAt: bs.updated_at || 0,
  }
}

function baseReq() {
  return {
    op: 'normalize',
    state: { version: 1, seconds: EMPTY_BUCKETS(), daily: [], updated_at: 0 },
    strand: '',
    delta_seconds: 0,
    day: '',
    now_ms: 0,
    scope: 'all',
    buckets: EMPTY_BUCKETS(),
    seconds: 0,
    resolve: {
      tab: '',
      practice_mode: '',
      listening_mode: '',
      speaking_mode: '',
      study_subtab: '',
      exam_activity: '',
    },
  }
}

export function createEmptyStrandsState() {
  return {
    version: 1,
    seconds: EMPTY_BUCKETS(),
    daily: {},
    updatedAt: 0,
  }
}

export function normalizeStrandsState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyStrandsState()
  const out = invokeJsonSync('janulus_strands', {
    ...baseReq(),
    op: 'normalize',
    state: toBloodState(raw),
  })
  return fromBloodState(out)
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
 * Four Strands via Blood/WASM (or null for menus, docs, matrix, and progress views).
 */
export function resolveActiveStrand({
  tab = '',
  practiceMode = 'recall',
  listeningMode = 'dictation',
  speakingMode = 'roleplay',
  studySubtab = 'workbook',
  examActivity = null,
} = {}) {
  const res = invokeJsonSync('janulus_strands', {
    ...baseReq(),
    op: 'resolve',
    resolve: {
      tab: String(tab || ''),
      practice_mode: String(practiceMode || ''),
      listening_mode: String(listeningMode || ''),
      speaking_mode: String(speakingMode || ''),
      study_subtab: String(studySubtab || ''),
      exam_activity: examActivity ? String(examActivity) : '',
    },
  })
  return res.strand || null
}

/** Adds bounded real elapsed seconds to the given strand and day bucket via Blood/WASM. */
export function addStrandSeconds(state, strand, deltaSeconds, day = todayKey(), nowMs = Date.now()) {
  const out = invokeJsonSync('janulus_strands', {
    ...baseReq(),
    op: 'add',
    state: toBloodState(state),
    strand: String(strand || ''),
    delta_seconds: Math.floor(Number(deltaSeconds) || 0),
    day: String(day || ''),
    now_ms: Number(nowMs) || 0,
  })
  return fromBloodState(out)
}

/** Largest-remainder percentage split computed in Blood/WASM so non-zero totals sum to 100%. */
export function computePercentages(counts) {
  return invokeJsonSync('janulus_strands', {
    ...baseReq(),
    op: 'pct',
    buckets: safeBucket(counts),
  })
}

export function formatStrandDuration(seconds = 0) {
  const res = invokeJsonSync('janulus_strands', {
    ...baseReq(),
    op: 'format',
    seconds: Math.max(0, Math.floor(Number(seconds) || 0)),
  })
  return res.formatted
}

/**
 * Computes Paul Nation's Four Strands balance strictly from real active seconds via Blood/WASM.
 * scope: 'all' (total accumulated) or 'today' (current calendar day).
 */
export function computeFourStrandsFromTime(state, { scope = 'all', day = todayKey() } = {}) {
  const r = invokeJsonSync('janulus_strands', {
    ...baseReq(),
    op: 'report',
    state: toBloodState(state),
    scope: scope === 'today' ? 'today' : 'all',
    day: String(day || ''),
  })
  const mapItem = (it) => ({
    id: it.id,
    label: it.label,
    detail: it.detail,
    accent: it.accent,
    tab: it.tab,
    cta: it.cta,
    seconds: it.seconds,
    minutes: it.minutes,
    formattedTime: it.formatted_time,
    pct: it.pct,
  })
  return {
    scope: r.scope,
    isRealTime: r.is_real_time,
    totalSeconds: r.total_seconds,
    totalMinutes: r.total_minutes,
    formattedTotal: r.formatted_total,
    strands: r.strands.map(mapItem),
    weakest: mapItem(r.weakest),
  }
}
