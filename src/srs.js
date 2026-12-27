const DAY_MS = 24 * 60 * 60 * 1000
const MIN_MS = 60 * 1000

export const SRS_KEY = 'janulus.srs.v1'
export const LEGACY_PROGRESS_KEY = 'janulus.progress.v1'
export const LEECH_THRESHOLD = 3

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

/**
 * Normalizes legacy Blood-engine glosses stored in SRS meta before the polarity fix:
 *  - "− · él · necesitar · ahorrar algo" -> "él · no necesitar · ahorrar algo"
 *  - "? · ella · deber · aprender inglés" -> "¿ella · deber · aprender inglés?"
 */
export function normalizeLegacyGloss(gloss) {
  const s = String(gloss || '').trim()
  if (!s) return s
  const negMatch = s.match(/^[−-]\s*·\s*([^·]+?)\s*·\s*([^·]+?)\s*·\s*(.+)$/)
  if (negMatch) {
    const [, subj, pat, rest] = negMatch
    const patClean = pat.trim()
    const negPat = /^no\s/i.test(patClean) ? patClean : `no ${patClean}`
    return `${subj.trim()} · ${negPat} · ${rest.trim()}`
  }
  const qMatch = s.match(/^\?\s*·\s*([^·]+?)\s*·\s*([^·]+?)\s*·\s*(.+)$/)
  if (qMatch) {
    const [, subj, pat, rest] = qMatch
    const cleanRest = rest.trim().replace(/\?+$/, '')
    return `¿${subj.trim()} · ${pat.trim()} · ${cleanRest}?`
  }
  return s
}

/** Suggests the matching SM-2 grade from an active-recall diff verdict. */
export function suggestGrade(verdict) {
  if (!verdict || verdict.empty) return null
  if (verdict.exact || verdict.accuracy >= 95) return 'easy'
  if (verdict.accuracy >= 75) return 'good'
  return 'again'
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

function computeNextSchedule(prev, grade, now) {
  let { reps = 0, lapses = 0, intervalDays = 0, ease = 2.5, dueAt: prevDue = 0 } = prev || {}
  const overdueDays = prevDue > 0 && now > prevDue ? (now - prevDue) / DAY_MS : 0
  // Spacing effect bonus: successfully recalling an overdue item strengthens memory more.
  const overdueBonus =
    intervalDays >= 1 && overdueDays >= intervalDays * 0.25
      ? Math.min(intervalDays, overdueDays * 0.5)
      : 0

  if (grade === 'again') {
    return {
      reps: 0,
      lapses: lapses + 1,
      intervalDays: 0,
      ease: Math.max(1.3, Number((ease - 0.2).toFixed(2))),
      status: 'learning',
      dueAt: now + 10 * MIN_MS,
      isSuccess: false,
    }
  }

  if (grade === 'easy') {
    const base =
      reps === 0
        ? 2
        : reps === 1
          ? 4
          : Math.max(4, Math.round((intervalDays + overdueBonus) * ease * 1.3))
    return {
      reps: reps + 1,
      lapses,
      intervalDays: base,
      ease: Math.min(3.2, Number((ease + 0.15).toFixed(2))),
      status: 'known',
      dueAt: now + base * DAY_MS,
      isSuccess: true,
    }
  }

  // good
  const base =
    reps === 0
      ? 1
      : reps === 1
        ? 3
        : Math.max(4, Math.round((intervalDays + overdueBonus) * ease))
  const nextReps = reps + 1
  return {
    reps: nextReps,
    lapses,
    intervalDays: base,
    ease,
    status: nextReps >= 2 ? 'known' : 'learning',
    dueAt: now + base * DAY_MS,
    isSuccess: true,
  }
}

/**
 * SM-2 mejorado con:
 * - bonus por recuerdo tardío (spacing effect real)
 * - contador de intentos / aciertos para retención real
 * - detección de leeches (lapses >= 3)
 */
export function reviewItem(state, key, grade, meta = {}, kind = 'phrase', now = Date.now()) {
  const prev = state[key] || defaultEntry(kind, meta)
  const sched = computeNextSchedule(prev, grade, now)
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
      correctCount: prevCorrect + (sched.isSuccess ? 1 : 0),
      intervalDays: sched.intervalDays,
      ease: sched.ease,
      dueAt: sched.dueAt,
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

/** Preview exact formatted intervals for Again / Good / Easy buttons. */
export function previewIntervals(entry, now = Date.now()) {
  const base = entry || defaultEntry()
  return {
    again: formatInterval(computeNextSchedule(base, 'again', now).intervalDays),
    good: formatInterval(computeNextSchedule(base, 'good', now).intervalDays),
    easy: formatInterval(computeNextSchedule(base, 'easy', now).intervalDays),
  }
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
      // Prioritize leeches slightly, then most overdue items.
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
  let totalAttempts = 0
  let totalCorrect = 0
  let leechCount = 0
  let matureCount = 0

  for (const entry of Object.values(srs || {})) {
    const att = Number(entry.attempts ?? ((entry.reps || 0) + (entry.lapses || 0)))
    const cor = Number(entry.correctCount ?? (entry.reps || 0))
    totalAttempts += att
    totalCorrect += Math.min(att, cor)
    if (isLeech(entry)) leechCount += 1
    if ((entry.intervalDays || 0) >= 7) matureCount += 1
  }

  return {
    totalAttempts,
    totalCorrect,
    retentionPct: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null,
    leechCount,
    matureCount,
  }
}

export function getSrsSummary(srs, now = Date.now()) {
  const byKind = {
    phrase: { total: 0, known: 0, learning: 0, due: 0 },
    wb: { total: 0, known: 0, learning: 0, due: 0 },
    vocab: { total: 0, known: 0, learning: 0, due: 0 },
    listening: { total: 0, known: 0, learning: 0, due: 0 },
    speaking: { total: 0, known: 0, learning: 0, due: 0 },
  }
  let dueTotal = 0
  let knownTotal = 0
  let learningTotal = 0

  for (const entry of Object.values(srs || {})) {
    const k = entry.kind in byKind ? entry.kind : 'phrase'
    byKind[k].total += 1
    if (entry.status === 'known') {
      byKind[k].known += 1
      knownTotal += 1
    } else if (entry.status === 'learning') {
      byKind[k].learning += 1
      learningTotal += 1
    }
    if (isDue(entry, now)) {
      byKind[k].due += 1
      dueTotal += 1
    }
  }
  return { dueTotal, knownTotal, learningTotal, total: knownTotal + learningTotal, byKind }
}

export function formatInterval(days) {
  if (!days || days <= 0) return '10 min'
  if (days === 1) return '1 día'
  if (days < 30) return `${days} días`
  const months = Math.round(days / 30)
  return months === 1 ? '1 mes' : `${months} meses`
}
