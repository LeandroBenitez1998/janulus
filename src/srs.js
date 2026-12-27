import { invokeJsonSync } from './engine.js'

const DAY_MS = 24 * 60 * 60 * 1000

export const SRS_KEY = 'janulus.srs.v1'
export const LEGACY_PROGRESS_KEY = 'janulus.progress.v1'
export const LEECH_THRESHOLD = 3

function baseSrsReq() {
  return {
    op: 'gloss',
    gloss: '',
    empty: false,
    exact: false,
    accuracy: 0,
    days: 0,
    now_ms: 0,
    sched: { reps: 0, lapses: 0, interval_days: 0, ease: 2.5, due_at: 0, now_ms: 0, grade: 'good' },
    entries: [],
  }
}

function toEntryList(srs = {}) {
  return Object.values(srs || {}).map((entry) => ({
    kind: entry.kind || 'phrase',
    status: entry.status || 'new',
    reps: Number(entry.reps || 0),
    lapses: Number(entry.lapses || 0),
    attempts: Number(entry.attempts ?? ((entry.reps || 0) + (entry.lapses || 0))),
    correct_count: Number(entry.correctCount ?? (entry.reps || 0)),
    interval_days: Number(entry.intervalDays || 0),
    due_at: Number(entry.dueAt || 0),
  }))
}

export function phraseKey(text) {
  return `phrase:${String(text || '').trim()}`
}

export function wbKey(exerciseId, label) {
  return `wb:${exerciseId}:${label ?? 'open'}`
}

export function vocabKey(entryId) {
  return `vocab:${entryId}`
}

export function listeningKey(text) {
  return `listening:${String(text || '').trim().toLowerCase()}`
}

export function speakingKey(text) {
  return `speaking:${String(text || '').trim().toLowerCase()}`
}

/** Normalizes legacy Blood-engine glosses stored in SRS meta via Blood/WASM. */
export function normalizeLegacyGloss(gloss) {
  const s = String(gloss || '').trim()
  if (!s) return s
  return invokeJsonSync('janulus_srs', {
    ...baseSrsReq(),
    op: 'gloss',
    gloss: s,
  }).value
}

/** Suggests the matching SM-2 grade from an active-recall diff verdict via Blood/WASM. */
export function suggestGrade(verdict) {
  if (!verdict || verdict.empty) return null
  const res = invokeJsonSync('janulus_srs', {
    ...baseSrsReq(),
    op: 'suggest',
    empty: Boolean(verdict.empty),
    exact: Boolean(verdict.exact),
    accuracy: Math.max(0, Math.floor(Number(verdict.accuracy) || 0)),
  })
  return res.value || null
}

function defaultEntry(kind = 'phrase', meta = {}) {
  return {
    kind,
    status: 'new',
    reps: 0,
    lapses: 0,
    attempts: 0,
    correctCount: 0,
    intervalDays: 0,
    ease: 2.5,
    dueAt: 0,
    lastAt: 0,
    meta,
  }
}

/** Migrate legacy progress.v1 entries (phrase text -> {status, seen, at}) into srs.v1. */
export function migrateLegacyProgress(legacy, now = Date.now()) {
  const out = {}
  if (!legacy || typeof legacy !== 'object') return out
  for (const [text, info] of Object.entries(legacy)) {
    if (!text || !info) continue
    const key = phraseKey(text)
    const status = info.status === 'known' ? 'known' : info.status === 'learning' ? 'learning' : 'new'
    const lastAt = Number(info.at) || now
    const reps = status === 'known' ? Math.max(1, Number(info.seen) || 1) : 0
    const intervalDays = status === 'known' ? 3 : 0
    out[key] = {
      kind: 'phrase',
      status,
      reps,
      lapses: status === 'learning' ? 1 : 0,
      attempts: reps,
      correctCount: status === 'known' ? reps : 0,
      intervalDays,
      ease: 2.5,
      dueAt: status === 'known' ? lastAt + intervalDays * DAY_MS : now,
      lastAt,
      meta: { text },
    }
  }
  return out
}

export function loadSrs() {
  try {
    const raw = localStorage.getItem(SRS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') return parsed
    }
    const legacyRaw = localStorage.getItem(LEGACY_PROGRESS_KEY)
    if (legacyRaw) {
      const migrated = migrateLegacyProgress(JSON.parse(legacyRaw))
      saveSrs(migrated)
      return migrated
    }
    return {}
  } catch {
    return {}
  }
}

export function saveSrs(srs) {
  try {
    localStorage.setItem(SRS_KEY, JSON.stringify(srs))
  } catch {
    /* almacenamiento no disponible */
  }
}

/**
 * SM-2 mejorado ejecutado directamente en Blood/WASM (`janulus_srs_next`):
 * - bonus por recuerdo tardío (spacing effect real)
 * - contador de intentos / aciertos para retención real
 * - detección de leeches (lapses >= 3)
 */
export function reviewItem(state, key, grade, meta = {}, kind = 'phrase', now = Date.now()) {
  const prev = state[key] || defaultEntry(kind, meta)
  const sched = invokeJsonSync('janulus_srs_next', {
    reps: prev.reps || 0,
    lapses: prev.lapses || 0,
    interval_days: prev.intervalDays || 0,
    ease: prev.ease ?? 2.5,
    due_at: prev.dueAt || 0,
    now_ms: now,
    grade,
  })
  const prevAttempts = Number(prev.attempts ?? ((prev.reps || 0) + (prev.lapses || 0)))
  const prevCorrect = Number(prev.correctCount ?? (prev.reps || 0))

  return {
    ...state,
    [key]: {
      kind: prev.kind || kind,
      status: sched.status,
      reps: sched.reps,
      lapses: sched.lapses,
      attempts: prevAttempts + 1,
      correctCount: prevCorrect + (sched.is_success ? 1 : 0),
      intervalDays: sched.interval_days,
      ease: sched.ease,
      dueAt: sched.due_at,
      lastAt: now,
      meta: { ...(prev.meta || {}), ...meta },
    },
  }
}

/**
 * Reverts a single preceding failure ('again') before recording a 'good' override
 * (used when the learner marks a valid synonym/variant with "Era válida igual").
 */
export function overrideLastFailure(state, key, meta = {}, kind = 'wb', now = Date.now()) {
  const prev = state[key]
  if (!prev) return reviewItem(state, key, 'good', meta, kind, now)
  const trimmed = {
    ...prev,
    lapses: Math.max(0, (prev.lapses || 0) - 1),
    attempts: Math.max(0, Number(prev.attempts ?? ((prev.reps || 0) + (prev.lapses || 0))) - 1),
  }
  return reviewItem({ ...state, [key]: trimmed }, key, 'good', meta, kind, now)
}

/** Preview exact formatted intervals for Again / Good / Easy buttons via Blood/WASM. */
export function previewIntervals(entry, now = Date.now()) {
  const base = entry || defaultEntry()
  return invokeJsonSync('janulus_srs', {
    ...baseSrsReq(),
    op: 'preview',
    sched: {
      reps: base.reps || 0,
      lapses: base.lapses || 0,
      interval_days: base.intervalDays || 0,
      ease: base.ease ?? 2.5,
      due_at: base.dueAt || 0,
      now_ms: now,
      grade: 'good',
    },
  })
}

export function enrollItem(state, key, kind, meta = {}, now = Date.now()) {
  if (state[key]) return state
  return {
    ...state,
    [key]: {
      ...defaultEntry(kind, meta),
      status: 'learning',
      dueAt: now,
      lastAt: now,
    },
  }
}

export function getStatus(srs, key) {
  return srs[key]?.status || 'new'
}

export function isDue(entry, now = Date.now()) {
  if (!entry) return false
  return entry.status !== 'new' && (entry.dueAt || 0) <= now
}

export function isLeech(entry) {
  return Boolean(entry && (entry.lapses || 0) >= LEECH_THRESHOLD)
}

export function getLeechItems(srs) {
  return Object.entries(srs || {})
    .filter(([, entry]) => isLeech(entry))
    .sort((a, b) => (b[1].lapses || 0) - (a[1].lapses || 0))
    .map(([key, entry]) => ({ key, ...entry }))
}

export function getDueItems(srs, kind = null, now = Date.now()) {
  return Object.entries(srs || {})
    .filter(([, entry]) => (!kind || entry.kind === kind) && isDue(entry, now))
    .sort((a, b) => {
      const leechDiff = (isLeech(b[1]) ? 1 : 0) - (isLeech(a[1]) ? 1 : 0)
      if (leechDiff !== 0) return leechDiff
      return (a[1].dueAt || 0) - (b[1].dueAt || 0)
    })
    .map(([key, entry]) => ({ key, ...entry }))
}

/**
 * Interleaves due items across SRS kinds (phrase, vocab, wb, listening, speaking)
 * because interleaved retrieval strengthens discrimination vs blocked practice.
 */
export function interleaveItems(items) {
  const buckets = new Map()
  for (const item of items || []) {
    const k = item.kind || 'phrase'
    if (!buckets.has(k)) buckets.set(k, [])
    buckets.get(k).push(item)
  }
  const queues = Array.from(buckets.values())
  const out = []
  let added = true
  while (added) {
    added = false
    for (const q of queues) {
      if (q.length > 0) {
        out.push(q.shift())
        added = true
      }
    }
  }
  return out
}

export function getRetentionStats(srs) {
  const res = invokeJsonSync('janulus_srs', {
    ...baseSrsReq(),
    op: 'stats',
    entries: toEntryList(srs),
  })
  return {
    totalAttempts: res.total_attempts,
    totalCorrect: res.total_correct,
    retentionPct: res.has_retention ? res.retention_pct : null,
    leechCount: res.leech_count,
    matureCount: res.mature_count,
  }
}

export function getSrsSummary(srs, now = Date.now()) {
  const res = invokeJsonSync('janulus_srs', {
    ...baseSrsReq(),
    op: 'summary',
    now_ms: now,
    entries: toEntryList(srs),
  })
  return {
    dueTotal: res.due_total,
    knownTotal: res.known_total,
    learningTotal: res.learning_total,
    total: res.total,
    byKind: {
      phrase: res.phrase,
      wb: res.wb,
      vocab: res.vocab,
      listening: res.listening,
      speaking: res.speaking,
    },
  }
}

export function formatInterval(days) {
  return invokeJsonSync('janulus_srs', {
    ...baseSrsReq(),
    op: 'interval',
    days: Math.floor(Number(days) || 0),
  }).value
}
