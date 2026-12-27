import { todayKey } from './coach.js'
import { invokeJsonSync } from './engine.js'
import { getLevelInfo } from './gamification.js'
import { getRetentionStats, getSrsSummary } from './srs.js'
import { computeFourStrandsFromTime } from './strands.js'

export const SECTION_LABELS = {
  today: 'Hoy · Plan diario',
  practice: 'Práctica · Matriz activa',
  listening: 'Oído · Input y pronunciación',
  speaking: 'Habla · Producción',
  study: 'Estudio · Gramática y Workbook',
  exams: 'Exámenes · Evaluación IELTS',
  matrix: 'Matriz · Bloques Janulus',
  progress: 'Progreso · Métricas reales',
  docs: 'Docs · Guía del método',
}

function toBloodSnapshot(s = {}) {
  return {
    active_level: String(s.activeLevel || 'A1'),
    placement_level: String(s.placementLevel || ''),
    placement_pct: Number(s.placementPct ?? 0),
    has_placement: Boolean(s.placementLevel),
    topic_id: String(s.topicId || ''),
    topic_title: String(s.topicTitle || ''),
    xp: Number(s.xp || 0),
    streak: Number(s.streak || 0),
    today_reps: Number(s.todayReps || 0),
    done_blocks: Number(s.doneBlocks || 0),
    srs_total: Number(s.srsTotal || 0),
    srs_due: Number(s.srsDue || 0),
    has_retention: s.retentionPct != null,
    retention_pct: Number(s.retentionPct ?? 0),
    total_attempts: Number(s.totalAttempts || 0),
    mature_count: Number(s.matureCount || 0),
    leech_count: Number(s.leechCount || 0),
    wb_tracked: Number(s.wbTracked || 0),
    wb_mastered: Number(s.wbMastered || 0),
    wb_due: Number(s.wbDue || 0),
    strands_formatted: String(s.strandsFormatted || '0 min'),
    weakest_strand: String(s.weakestStrand || ''),
    strands_breakdown: (s.strandsBreakdown || []).map((st) => ({
      id: String(st.id || ''),
      label: String(st.label || ''),
      formatted_time: String(st.formattedTime || '0 min'),
      pct: Number(st.pct || 0),
    })),
    recent_errors: (s.recentErrors || []).map((e) => ({
      heard: String(e.heard || ''),
      better: String(e.better || ''),
      why_es: String(e.whyEs || ''),
      source: String(e.source || ''),
    })),
    exams_taken: Number(s.examsTaken || 0),
    has_best_exam: s.bestExamBand != null && s.bestExamBand > 0,
    best_exam_band: Number(s.bestExamBand || 0),
  }
}

function emptyAvatar() {
  return {
    mic_listening: false,
    busy: false,
    speaking: false,
    has_feedback: false,
    last_error: false,
    error_count: 0,
  }
}

/**
 * Builds a strictly factual snapshot of the learner's real progress inside Janulus.
 * Every underlying metric is computed in Blood/WASM.
 */
export function buildLearnerSnapshot({
  activeLevel = 'A1',
  curriculum = null,
  lastTopicId = '',
  srs = {},
  strandsState = null,
  coachState = null,
  game = null,
  streak = 0,
  errorLog = [],
  examHistory = {},
  placement = null,
} = {}) {
  const srsSummary = getSrsSummary(srs)
  const retention = getRetentionStats(srs)
  const strandsToday = computeFourStrandsFromTime(strandsState, { scope: 'today' })
  const lvl = getLevelInfo(game?.xp || 0)
  const day = todayKey()
  const todayReps = Number(coachState?.activity?.[day] || 0)
  const doneBlocks = (coachState?.doneBlocks?.[day] || []).length

  const topicMeta = lastTopicId ? curriculum?.topics?.[lastTopicId] : null
  const recentErrors = (errorLog || [])
    .slice(0, 5)
    .map((e) => ({
      heard: String(e.heard || '').trim(),
      better: String(e.better || '').trim(),
      whyEs: String(e.whyEs || '').trim(),
      source: e.source || '',
    }))
    .filter((e) => e.heard || e.better)

  const examEntries = Object.entries(examHistory || {})
    .map(([id, rec]) => ({
      id,
      bestBand: rec?.bestBand ?? 0,
      lastBand: rec?.lastBand ?? 0,
      passed: Boolean(rec?.passed),
      attempts: rec?.attempts || 0,
    }))
    .filter((e) => e.attempts > 0)

  const wbSummary = srsSummary.byKind.wb || { total: 0, known: 0, due: 0 }

  return {
    activeLevel,
    placementLevel: placement?.recommended || null,
    placementPct: placement?.pct ?? null,
    topicId: topicMeta?.id || lastTopicId || null,
    topicTitle: topicMeta?.title || null,
    xp: lvl.xp,
    appLevel: lvl.level,
    rank: lvl.rank,
    streak,
    todayReps,
    doneBlocks,
    srsTotal: srsSummary.total,
    srsDue: srsSummary.dueTotal,
    retentionPct: retention.retentionPct,
    totalAttempts: retention.totalAttempts,
    matureCount: retention.matureCount,
    leechCount: retention.leechCount,
    wbTracked: wbSummary.total,
    wbMastered: wbSummary.known,
    wbDue: wbSummary.due,
    strandsTotalMin: strandsToday.totalMinutes,
    strandsFormatted: strandsToday.formattedTotal,
    weakestStrand: strandsToday.totalSeconds > 0 ? strandsToday.weakest.label : null,
    strandsBreakdown: strandsToday.strands.map((s) => ({
      id: s.id,
      label: s.label,
      formattedTime: s.formattedTime,
      pct: s.pct,
    })),
    recentErrors,
    examsTaken: examEntries.length,
    bestExamBand: examEntries.length ? Math.max(...examEntries.map((e) => e.bestBand || 0)) : null,
  }
}

export function buildTutorSystemPrompt({ snapshot, langMode = 'bilingual' } = {}) {
  return invokeJsonSync('janulus_tutor', {
    op: 'system_prompt',
    text: '',
    fallback_lang: 'en',
    lang_mode: String(langMode || 'bilingual'),
    tab: '',
    sub_mode: '',
    snapshot: toBloodSnapshot(snapshot),
    avatar: emptyAvatar(),
  }).value
}

export function buildQuickPrompts(snapshot = {}) {
  return invokeJsonSync('janulus_tutor', {
    op: 'quick_prompts',
    text: '',
    fallback_lang: 'en',
    lang_mode: 'bilingual',
    tab: '',
    sub_mode: '',
    snapshot: toBloodSnapshot(snapshot),
    avatar: emptyAvatar(),
  }).prompts
}

/** Lightweight heuristic executed in Blood/WASM so TTS picks the right voice language. */
export function detectReplyLang(text = '', fallback = 'en') {
  return invokeJsonSync('janulus_tutor', {
    op: 'lang',
    text: String(text || ''),
    fallback_lang: fallback === 'es' ? 'es' : 'en',
    lang_mode: 'bilingual',
    tab: '',
    sub_mode: '',
    snapshot: toBloodSnapshot({}),
    avatar: emptyAvatar(),
  }).value
}

/** Real-data, section-aware coaching guidance computed in Blood/WASM. */
export function buildSectionGuidance({ tab = 'today', subMode = '', snapshot = {} } = {}) {
  const g = invokeJsonSync('janulus_tutor', {
    op: 'guidance',
    text: '',
    fallback_lang: 'en',
    lang_mode: 'bilingual',
    tab: String(tab || 'today'),
    sub_mode: String(subMode || ''),
    snapshot: toBloodSnapshot(snapshot),
    avatar: emptyAvatar(),
  })
  return {
    sectionLabel: g.section_label,
    title: g.title,
    body: g.body,
    actionLabel: g.action_label,
    actionTab: g.action_tab,
    urgent: g.urgent,
  }
}

/** Real-data 4-step priority roadmap computed in Blood/WASM. */
export function buildGlobalRoadmapSteps(snapshot = {}) {
  return invokeJsonSync('janulus_tutor', {
    op: 'roadmap',
    text: '',
    fallback_lang: 'en',
    lang_mode: 'bilingual',
    tab: '',
    sub_mode: '',
    snapshot: toBloodSnapshot(snapshot),
    avatar: emptyAvatar(),
  }).steps
}
