import { todayKey } from './coach.js'
import { invokeJsonSync } from './engine.js'

export const GAME_KEY = 'janulus.game.v1'
export const DAILY_XP_GOAL = 100
export const MAX_FREEZES = 3

export const DAILY_QUEST_DEFS = [
  {
    id: 'practice_5',
    title: 'Calentá el motor',
    desc: 'Calificá 5 frases en Práctica',
    target: 5,
    xp: 25,
    metric: 'practice',
    accent: 'sky',
    actionTab: 'practice',
  },
  {
    id: 'listen_3',
    title: 'Oído fino',
    desc: 'Completá 3 chequeos de Oído',
    target: 3,
    xp: 30,
    metric: 'listening',
    accent: 'green',
    actionTab: 'listening',
  },
  {
    id: 'active_3',
    title: 'Constructor activo',
    desc: 'Sumá 3 ítems en Estudio o Habla',
    target: 3,
    xp: 30,
    metric: 'active',
    accent: 'amber',
    actionTab: 'study',
  },
]

export const DAILY_CHEST_XP = 50

export const ACHIEVEMENTS = [
  { id: 'first_xp', title: 'Primera chispa', desc: 'Ganá tu primer XP', icon: '✦', accent: 'amber' },
  { id: 'combo_5', title: 'En zona', desc: 'Lográ un combo de 5 seguidas', icon: '⚡', accent: 'sky' },
  { id: 'combo_10', title: 'Imparable', desc: 'Lográ un combo de 10 seguidas', icon: '🔥', accent: 'amber' },
  { id: 'perfect_ear', title: 'Oído quirúrgico', desc: 'Clavá un dictado al 100%', icon: '◎', accent: 'green' },
  { id: 'voice_on', title: 'Voz activa', desc: 'Practicá un turno en Habla', icon: '◈', accent: 'violet' },
  { id: 'daily_goal', title: 'Meta del día', desc: 'Llegá a 100 XP en un día', icon: '★', accent: 'amber' },
  { id: 'chest_1', title: 'Cazador de cofres', desc: 'Abrí tu primer cofre diario', icon: '◆', accent: 'amber' },
  { id: 'all_blocks', title: 'Sesión redonda', desc: 'Completá los 4 bloques de Hoy', icon: '✓', accent: 'green' },
  { id: 'streak_3', title: 'Racha de 3', desc: '3 días seguidos estudiando', icon: '3', accent: 'amber' },
  { id: 'streak_7', title: 'Semana de fuego', desc: '7 días seguidos estudiando', icon: '7', accent: 'amber' },
  { id: 'xp_500', title: 'Medio millar', desc: 'Acumulá 500 XP totales', icon: 'V', accent: 'sky' },
  { id: 'xp_1000', title: 'Mil puntos', desc: 'Acumulá 1.000 XP totales', icon: 'M', accent: 'violet' },
]

export const XP_TABLE = {
  'phrase:again': 2,
  'phrase:good': 10,
  'phrase:easy': 15,
  'listening:again': 2,
  'listening:good': 12,
  'listening:easy': 18,
  'dictation:perfect': 25,
  'wb:wrong': 2,
  'wb:correct': 12,
  'vocab:review': 10,
  'speaking:turn': 10,
  'speaking:feedback': 25,
  'exam:complete': 100,
  'block:complete': 30,
}

function baseGameReq() {
  return {
    op: 'level',
    xp: 0,
    level: 1,
    combo: 0,
    prev_combo: 0,
    event_type: '',
    success: true,
    event_xp: -1,
    block_id: '',
    claimed_blocks: [],
    claimed_quests: [],
    chest_claimed: false,
    daily_xp: 0,
    daily_goal_xp: DAILY_XP_GOAL,
    goal_celebrated: false,
    counts: { practice: 0, listening: 0, active: 0 },
    freezes: 1,
    best_combo: 0,
    perfect_dictations: 0,
    speaking_total: 0,
    chests_total: 0,
    unlocked: [],
    all_blocks_done: false,
    streak: 0,
    day: '',
    quest_id: '',
    activity: [],
    frozen_days: [],
  }
}

function mapLevelInfo(info) {
  return {
    level: info.level,
    rank: info.rank,
    xp: info.xp,
    intoLevel: info.into_level,
    span: info.span,
    nextFloor: info.next_floor,
    pct: info.pct,
  }
}

function achDefsByIds(ids = []) {
  return ids.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean)
}

export function levelThreshold(level) {
  const res = invokeJsonSync('janulus_game', {
    ...baseGameReq(),
    op: 'threshold',
    level: Math.max(1, Math.floor(Number(level) || 1)),
  })
  return res.threshold
}

export function getLevelInfo(xp = 0) {
  const res = invokeJsonSync('janulus_game', {
    ...baseGameReq(),
    op: 'level',
    xp: Math.max(0, Math.floor(Number(xp) || 0)),
  })
  return mapLevelInfo(res)
}

export function getComboMultiplier(combo = 0) {
  const res = invokeJsonSync('janulus_game', {
    ...baseGameReq(),
    op: 'combo',
    combo: Math.max(0, Math.floor(Number(combo) || 0)),
  })
  return res.multiplier
}

export function emptyDaily() {
  return {
    xp: 0,
    counts: { practice: 0, listening: 0, active: 0 },
    claimedQuests: [],
    chestClaimed: false,
    goalCelebrated: false,
    claimedBlocks: [],
  }
}

export function emptyGameState() {
  return {
    xp: 0,
    dailyGoalXp: DAILY_XP_GOAL,
    combo: 0,
    bestCombo: 0,
    freezes: 1,
    frozenDays: [],
    soundEnabled: true,
    unlockedAchievements: [],
    totals: {
      practice: 0,
      listening: 0,
      perfectDictations: 0,
      workbook: 0,
      vocab: 0,
      speaking: 0,
      exams: 0,
      chests: 0,
      blocks: 0,
    },
    daily: {},
  }
}

export function loadGameState() {
  try {
    const raw = localStorage.getItem(GAME_KEY)
    if (!raw) return emptyGameState()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return emptyGameState()
    const base = emptyGameState()
    return {
      ...base,
      ...parsed,
      totals: { ...base.totals, ...(parsed.totals || {}) },
      frozenDays: Array.isArray(parsed.frozenDays) ? parsed.frozenDays : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
    }
  } catch {
    return emptyGameState()
  }
}

export function saveGameState(state) {
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify(state))
  } catch {
    /* almacenamiento no disponible */
  }
}

export function getTodayBucket(state, now = new Date()) {
  const day = todayKey(now)
  const raw = state?.daily?.[day]
  const base = emptyDaily()
  if (!raw || typeof raw !== 'object') return { day, bucket: base }
  return {
    day,
    bucket: {
      ...base,
      ...raw,
      counts: { ...base.counts, ...(raw.counts || {}) },
      claimedQuests: Array.isArray(raw.claimedQuests) ? raw.claimedQuests : [],
      claimedBlocks: Array.isArray(raw.claimedBlocks) ? raw.claimedBlocks : [],
    },
  }
}

export function getDailyQuests(state, now = new Date()) {
  const { day, bucket } = getTodayBucket(state, now)
  const res = invokeJsonSync('janulus_game', {
    ...baseGameReq(),
    op: 'quests',
    day,
    counts: {
      practice: Number(bucket.counts.practice || 0),
      listening: Number(bucket.counts.listening || 0),
      active: Number(bucket.counts.active || 0),
    },
    claimed_quests: bucket.claimedQuests,
    chest_claimed: Boolean(bucket.chestClaimed),
  })
  return {
    day: res.day,
    quests: res.quests.map((q) => ({
      id: q.id,
      title: q.title,
      desc: q.desc,
      target: q.target,
      xp: q.xp,
      metric: q.metric,
      accent: q.accent,
      actionTab: q.action_tab,
      progress: q.progress,
      done: q.done,
      claimed: q.claimed,
      pct: q.pct,
    })),
    allDone: res.all_done,
    allClaimed: res.all_claimed,
    chestReady: res.chest_ready,
    chestClaimed: res.chest_claimed,
  }
}

/**
 * Reducer backed by Blood/WASM (`janulus_game`) for XP, combos, milestones,
 * daily goal, streak freeze auto-award, and achievement unlocking.
 */
export function applyGameEvent(prevState, event, ctx = {}) {
  const now = ctx.now || new Date()
  const base = prevState || emptyGameState()
  const { day, bucket } = getTodayBucket(base, now)
  const type = event.type

  const nextCounts = { ...bucket.counts }
  const nextTotals = { ...base.totals }
  const nextClaimedBlocks = [...bucket.claimedBlocks]

  if (type.startsWith('phrase:')) {
    nextCounts.practice += 1
    nextTotals.practice += 1
  } else if (type.startsWith('listening:') || type.startsWith('dictation:')) {
    nextCounts.listening += 1
    nextTotals.listening += 1
    if (type === 'dictation:perfect') nextTotals.perfectDictations += 1
  } else if (type.startsWith('wb:')) {
    nextCounts.active += 1
    nextTotals.workbook += 1
  } else if (type === 'vocab:review') {
    nextCounts.active += 1
    nextTotals.vocab += 1
  } else if (type.startsWith('speaking:')) {
    nextCounts.active += 1
    nextTotals.speaking += 1
  } else if (type === 'exam:complete') {
    nextTotals.exams = (nextTotals.exams || 0) + 1
    if (event.category === 'listening') {
      nextCounts.listening += 1
      nextTotals.listening += 1
    } else if (!event.empty) {
      nextCounts.active += 1
    }
  } else if (type === 'block:complete') {
    if (event.blockId && !bucket.claimedBlocks.includes(event.blockId)) {
      nextClaimedBlocks.push(event.blockId)
      nextTotals.blocks += 1
    }
  }

  const out = invokeJsonSync('janulus_game', {
    ...baseGameReq(),
    op: 'event',
    xp: Math.max(0, Math.floor(Number(base.xp) || 0)),
    combo: Math.max(0, Math.floor(Number(base.combo) || 0)),
    event_type: type,
    success: event.success !== false,
    event_xp: event.xp !== undefined ? Math.floor(Number(event.xp)) : -1,
    block_id: String(event.blockId || ''),
    claimed_blocks: bucket.claimedBlocks,
    daily_xp: Math.max(0, Math.floor(Number(bucket.xp) || 0)),
    daily_goal_xp: Number(base.dailyGoalXp || DAILY_XP_GOAL),
    goal_celebrated: Boolean(bucket.goalCelebrated),
    counts: nextCounts,
    freezes: Math.max(0, Math.floor(Number(base.freezes) || 0)),
    best_combo: Math.max(0, Math.floor(Number(base.bestCombo) || 0)),
    perfect_dictations: nextTotals.perfectDictations || 0,
    speaking_total: nextTotals.speaking || 0,
    chests_total: nextTotals.chests || 0,
    unlocked: base.unlockedAchievements || [],
    all_blocks_done: Boolean(ctx.allBlocksDone),
    streak: Math.max(0, Math.floor(Number(ctx.streak) || 0)),
    day,
  })

  if (out.duplicate) {
    return {
      state: base,
      reward: { xpGained: 0, multiplier: 1, duplicate: true },
    }
  }

  const draft = {
    ...base,
    xp: out.next_xp,
    combo: out.combo,
    bestCombo: out.best_combo,
    freezes: out.next_freezes,
    unlockedAchievements: out.unlocked_achievements,
    totals: nextTotals,
    daily: {
      ...(base.daily || {}),
      [day]: {
        ...bucket,
        xp: out.next_daily_xp,
        counts: nextCounts,
        claimedBlocks: nextClaimedBlocks,
        goalCelebrated: bucket.goalCelebrated || out.daily_goal_hit,
      },
    },
  }

  const beforeQuests = getDailyQuests(base, now).quests
  const afterQuests = getDailyQuests(draft, now).quests
  const newlyCompletedQuests = afterQuests.filter((q, idx) => q.done && !beforeQuests[idx].done)

  return {
    state: draft,
    reward: {
      type,
      xpGained: out.xp_gained,
      baseXp: out.base_xp,
      multiplier: out.multiplier,
      combo: out.combo,
      comboBroken: out.combo_broken,
      comboMilestone: out.combo_milestone || null,
      leveledUp: out.leveled_up,
      newLevel: out.leveled_up ? mapLevelInfo(out.new_level) : null,
      dailyGoalHit: out.daily_goal_hit,
      freezeEarned: out.freeze_earned,
      newlyCompletedQuests,
      newAchievements: achDefsByIds(out.new_achievements),
      isPerfect: out.is_perfect,
      isNegative: out.is_negative,
    },
  }
}

export function claimQuestReward(prevState, questId, ctx = {}) {
  const now = ctx.now || new Date()
  const base = prevState || emptyGameState()
  const { day, bucket } = getTodayBucket(base, now)
  const info = getDailyQuests(base, now)
  const quest = info.quests.find((q) => q.id === questId)
  if (!quest || !quest.done || quest.claimed) {
    return { state: base, reward: { xpGained: 0 } }
  }
  const res = applyGameEvent(
    {
      ...base,
      daily: {
        ...(base.daily || {}),
        [day]: {
          ...bucket,
          claimedQuests: [...bucket.claimedQuests, questId],
        },
      },
    },
    { type: 'quest:claim', xp: quest.xp, success: true },
    { now, streak: ctx.streak || 0 },
  )
  return {
    state: res.state,
    reward: {
      ...res.reward,
      type: 'quest:claim',
      questTitle: quest.title,
      multiplier: 1,
    },
  }
}

export function claimDailyChest(prevState, ctx = {}) {
  const now = ctx.now || new Date()
  const base = prevState || emptyGameState()
  const { day, bucket } = getTodayBucket(base, now)
  const info = getDailyQuests(base, now)
  if (!info.chestReady) return { state: base, reward: { xpGained: 0 } }

  const prevFreezes = Number(base.freezes || 0)
  const res = applyGameEvent(
    {
      ...base,
      totals: {
        ...base.totals,
        chests: (base.totals.chests || 0) + 1,
      },
      daily: {
        ...(base.daily || {}),
        [day]: {
          ...bucket,
          chestClaimed: true,
        },
      },
    },
    { type: 'chest:daily', xp: DAILY_CHEST_XP, success: true },
    { now, streak: ctx.streak || 0 },
  )
  const freezeEarned = prevFreezes < MAX_FREEZES
  const nextState = freezeEarned && res.state.freezes === prevFreezes
    ? { ...res.state, freezes: Math.min(MAX_FREEZES, prevFreezes + 1) }
    : res.state
  return {
    state: nextState,
    reward: {
      ...res.reward,
      type: 'chest:daily',
      multiplier: 1,
      freezeEarned,
      chestOpened: true,
    },
  }
}

/**
 * If yesterday was missed (0 activity) but 2 days ago had activity and we have a Streak Freeze,
 * Blood/WASM computes whether to consume 1 freeze automatically.
 */
export function applyStreakFreezeIfNeeded(gameState, activity = {}, now = new Date()) {
  const res = invokeJsonSync('janulus_game', {
    ...baseGameReq(),
    op: 'freeze',
    freezes: Math.max(0, Math.floor(Number(gameState?.freezes) || 0)),
    activity: Object.entries(activity || {})
      .filter(([day, count]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number(count) > 0)
      .map(([day, count]) => ({ day, count: Math.floor(Number(count)) })),
    frozen_days: Array.isArray(gameState?.frozenDays) ? gameState.frozenDays : [],
    day: todayKey(now),
  })
  if (!res.used) return { state: gameState, used: false }
  const frozen = new Set(gameState.frozenDays || [])
  frozen.add(res.frozen_day)
  return {
    state: {
      ...gameState,
      freezes: res.freezes,
      frozenDays: Array.from(frozen),
    },
    used: true,
    frozenDay: res.frozen_day,
  }
}

/** Merge real activity + frozen days for streak calculation. */
export function mergeActivityWithFreezes(activity = {}, frozenDays = []) {
  const merged = { ...activity }
  for (const day of frozenDays || []) {
    if (!Number(merged[day] || 0)) merged[day] = 1
  }
  return merged
}
