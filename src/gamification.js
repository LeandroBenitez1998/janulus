import { todayKey } from './coach.js'

export const GAME_KEY = 'janulus.game.v1'
export const DAILY_XP_GOAL = 100
export const MAX_FREEZES = 3

const RANKS = [
  { minLevel: 16, name: 'Janulus' },
  { minLevel: 12, name: 'Políglota' },
  { minLevel: 9, name: 'Fluido' },
  { minLevel: 7, name: 'Conversador' },
  { minLevel: 5, name: 'Constructor' },
  { minLevel: 3, name: 'Explorador' },
  { minLevel: 1, name: 'Aprendiz' },
]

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

export function levelThreshold(level) {
  let total = 0
  for (let lv = 1; lv < level; lv += 1) {
    total += 100 + (lv - 1) * 50
  }
  return total
}

export function getLevelInfo(xp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0))
  let level = 1
  while (safeXp >= levelThreshold(level + 1) && level < 100) {
    level += 1
  }
  const currentFloor = levelThreshold(level)
  const nextFloor = levelThreshold(level + 1)
  const span = Math.max(1, nextFloor - currentFloor)
  const intoLevel = safeXp - currentFloor
  const rank = RANKS.find((r) => level >= r.minLevel)?.name || 'Aprendiz'
  return {
    level,
    rank,
    xp: safeXp,
    intoLevel,
    span,
    nextFloor,
    pct: Math.min(100, Math.round((intoLevel / span) * 100)),
  }
}

export function getComboMultiplier(combo = 0) {
  if (combo >= 10) return 2
  if (combo >= 5) return 1.5
  return 1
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
  const quests = DAILY_QUEST_DEFS.map((def) => {
    const value = Number(bucket.counts[def.metric] || 0)
    const progress = Math.min(def.target, value)
    const done = progress >= def.target
    const claimed = bucket.claimedQuests.includes(def.id)
    return {
      ...def,
      progress,
      done,
      claimed,
      pct: Math.min(100, Math.round((progress / def.target) * 100)),
    }
  })
  const allDone = quests.every((q) => q.done)
  const allClaimed = quests.every((q) => q.claimed)
  return {
    day,
    quests,
    allDone,
    allClaimed,
    chestReady: allDone && !bucket.chestClaimed,
    chestClaimed: Boolean(bucket.chestClaimed),
  }
}

function maybeUnlockAchievements(state, ctx = {}) {
  const unlocked = new Set(state.unlockedAchievements || [])
  const newly = []
  const grant = (id) => {
    if (!unlocked.has(id)) {
      unlocked.add(id)
      const def = ACHIEVEMENTS.find((a) => a.id === id)
      if (def) newly.push(def)
    }
  }

  if (state.xp > 0) grant('first_xp')
  if (state.bestCombo >= 5) grant('combo_5')
  if (state.bestCombo >= 10) grant('combo_10')
  if (state.totals.perfectDictations >= 1) grant('perfect_ear')
  if (state.totals.speaking >= 1) grant('voice_on')
  if (ctx.dailyGoalHit) grant('daily_goal')
  if (state.totals.chests >= 1) grant('chest_1')
  if (ctx.allBlocksDone) grant('all_blocks')
  if ((ctx.streak || 0) >= 3) grant('streak_3')
  if ((ctx.streak || 0) >= 7) grant('streak_7')
  if (state.xp >= 500) grant('xp_500')
  if (state.xp >= 1000) grant('xp_1000')

  return {
    unlockedAchievements: Array.from(unlocked),
    newAchievements: newly,
  }
}

/**
 * Pure reducer that applies a learning event and returns:
 * { state, reward } where reward drives sound, confetti, +XP pops, banners & modals.
 */
export function applyGameEvent(prevState, event, ctx = {}) {
  const now = ctx.now || new Date()
  const base = prevState || emptyGameState()
  const { day, bucket } = getTodayBucket(base, now)
  const prevLevel = getLevelInfo(base.xp).level

  const type = event.type
  const isSuccess = event.success !== false
  const isNegative = type === 'phrase:again' || type === 'listening:again' || type === 'wb:wrong'
  const isComboNeutral =
    type === 'block:complete' ||
    type === 'vocab:review' ||
    type === 'speaking:turn' ||
    type === 'speaking:feedback' ||
    type === 'exam:complete'

  // Prevent farming block toggle bonus.
  if (type === 'block:complete' && event.blockId && bucket.claimedBlocks.includes(event.blockId)) {
    return {
      state: base,
      reward: { xpGained: 0, multiplier: 1, duplicate: true },
    }
  }

  let nextCombo = base.combo || 0
  let comboBroken = false
  if (isNegative || !isSuccess) {
    comboBroken = nextCombo >= 3
    nextCombo = 0
  } else if (!isComboNeutral) {
    nextCombo += 1
  }

  const multiplier = isNegative ? 1 : getComboMultiplier(nextCombo)
  const baseXp = Number(event.xp ?? XP_TABLE[type] ?? 0)
  const xpGained = isNegative ? baseXp : Math.round(baseXp * multiplier)
  const comboMilestone =
    !isNegative && nextCombo > (base.combo || 0) && [5, 10, 15, 20, 30, 50].includes(nextCombo)
      ? nextCombo
      : null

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
    if (event.blockId) nextClaimedBlocks.push(event.blockId)
    nextTotals.blocks += 1
  }

  const nextXp = Math.max(0, (base.xp || 0) + xpGained)
  const nextDailyXp = (bucket.xp || 0) + xpGained
  const goal = Number(base.dailyGoalXp || DAILY_XP_GOAL)
  const dailyGoalHit = !bucket.goalCelebrated && nextDailyXp >= goal

  const nextBucket = {
    ...bucket,
    xp: nextDailyXp,
    counts: nextCounts,
    claimedBlocks: nextClaimedBlocks,
    goalCelebrated: bucket.goalCelebrated || dailyGoalHit,
  }

  let draft = {
    ...base,
    xp: nextXp,
    combo: nextCombo,
    bestCombo: Math.max(base.bestCombo || 0, nextCombo),
    totals: nextTotals,
    daily: {
      ...(base.daily || {}),
      [day]: nextBucket,
    },
  }

  const newLevelInfo = getLevelInfo(nextXp)
  const leveledUp = newLevelInfo.level > prevLevel

  // Auto-award 1 Streak Freeze when hitting daily goal for the first time today (if < MAX_FREEZES)
  let freezeEarned = false
  if (dailyGoalHit && (draft.freezes || 0) < MAX_FREEZES) {
    draft = { ...draft, freezes: (draft.freezes || 0) + 1 }
    freezeEarned = true
  }

  const { unlockedAchievements, newAchievements } = maybeUnlockAchievements(draft, {
    dailyGoalHit: dailyGoalHit || nextDailyXp >= goal,
    allBlocksDone: Boolean(ctx.allBlocksDone),
    streak: ctx.streak || 0,
  })
  draft = { ...draft, unlockedAchievements }

  const beforeQuests = getDailyQuests(base, now).quests
  const afterQuests = getDailyQuests(draft, now).quests
  const newlyCompletedQuests = afterQuests.filter(
    (q, idx) => q.done && !beforeQuests[idx].done,
  )

  return {
    state: draft,
    reward: {
      type,
      xpGained,
      baseXp,
      multiplier,
      combo: nextCombo,
      comboBroken,
      comboMilestone,
      leveledUp,
      newLevel: leveledUp ? newLevelInfo : null,
      dailyGoalHit,
      freezeEarned,
      newlyCompletedQuests,
      newAchievements,
      isPerfect: type === 'dictation:perfect',
      isNegative,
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
  const prevLevel = getLevelInfo(base.xp).level
  const nextXp = (base.xp || 0) + quest.xp
  const nextDailyXp = (bucket.xp || 0) + quest.xp
  const goal = Number(base.dailyGoalXp || DAILY_XP_GOAL)
  const dailyGoalHit = !bucket.goalCelebrated && nextDailyXp >= goal

  let draft = {
    ...base,
    xp: nextXp,
    daily: {
      ...(base.daily || {}),
      [day]: {
        ...bucket,
        xp: nextDailyXp,
        claimedQuests: [...bucket.claimedQuests, questId],
        goalCelebrated: bucket.goalCelebrated || dailyGoalHit,
      },
    },
  }

  const newLevelInfo = getLevelInfo(nextXp)
  const leveledUp = newLevelInfo.level > prevLevel
  const { unlockedAchievements, newAchievements } = maybeUnlockAchievements(draft, {
    dailyGoalHit: dailyGoalHit || nextDailyXp >= goal,
    streak: ctx.streak || 0,
  })
  draft = { ...draft, unlockedAchievements }

  return {
    state: draft,
    reward: {
      type: 'quest:claim',
      xpGained: quest.xp,
      questTitle: quest.title,
      multiplier: 1,
      leveledUp,
      newLevel: leveledUp ? newLevelInfo : null,
      dailyGoalHit,
      newAchievements,
    },
  }
}

export function claimDailyChest(prevState, ctx = {}) {
  const now = ctx.now || new Date()
  const base = prevState || emptyGameState()
  const { day, bucket } = getTodayBucket(base, now)
  const info = getDailyQuests(base, now)
  if (!info.chestReady) return { state: base, reward: { xpGained: 0 } }

  const prevLevel = getLevelInfo(base.xp).level
  const nextXp = (base.xp || 0) + DAILY_CHEST_XP
  const nextDailyXp = (bucket.xp || 0) + DAILY_CHEST_XP
  const freezeEarned = (base.freezes || 0) < MAX_FREEZES
  const goal = Number(base.dailyGoalXp || DAILY_XP_GOAL)
  const dailyGoalHit = !bucket.goalCelebrated && nextDailyXp >= goal

  let draft = {
    ...base,
    xp: nextXp,
    freezes: freezeEarned ? (base.freezes || 0) + 1 : base.freezes || 0,
    totals: {
      ...base.totals,
      chests: (base.totals.chests || 0) + 1,
    },
    daily: {
      ...(base.daily || {}),
      [day]: {
        ...bucket,
        xp: nextDailyXp,
        chestClaimed: true,
        goalCelebrated: bucket.goalCelebrated || dailyGoalHit,
      },
    },
  }

  const newLevelInfo = getLevelInfo(nextXp)
  const leveledUp = newLevelInfo.level > prevLevel
  const { unlockedAchievements, newAchievements } = maybeUnlockAchievements(draft, {
    dailyGoalHit: dailyGoalHit || nextDailyXp >= goal,
    streak: ctx.streak || 0,
  })
  draft = { ...draft, unlockedAchievements }

  return {
    state: draft,
    reward: {
      type: 'chest:daily',
      xpGained: DAILY_CHEST_XP,
      multiplier: 1,
      freezeEarned,
      leveledUp,
      newLevel: leveledUp ? newLevelInfo : null,
      dailyGoalHit,
      newAchievements,
      chestOpened: true,
    },
  }
}

/**
 * If yesterday was missed (0 activity) but 2 days ago had activity and we have a Streak Freeze,
 * consume 1 freeze to protect the streak automatically.
 */
export function applyStreakFreezeIfNeeded(gameState, activity = {}, now = new Date()) {
  const freezes = Number(gameState?.freezes || 0)
  if (freezes <= 0) return { state: gameState, used: false }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const twoDaysAgo = new Date(today)
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)

  const yKey = todayKey(yesterday)
  const t2Key = todayKey(twoDaysAgo)
  const frozen = new Set(gameState.frozenDays || [])
  if (frozen.has(yKey)) return { state: gameState, used: false }

  const yCount = Number(activity[yKey] || 0)
  const t2Count = Number(activity[t2Key] || 0)
  if (yCount === 0 && t2Count > 0) {
    frozen.add(yKey)
    return {
      state: {
        ...gameState,
        freezes: freezes - 1,
        frozenDays: Array.from(frozen),
      },
      used: true,
      frozenDay: yKey,
    }
  }
  return { state: gameState, used: false }
}

/** Merge real activity + frozen days for streak calculation. */
export function mergeActivityWithFreezes(activity = {}, frozenDays = []) {
  const merged = { ...activity }
  for (const day of frozenDays || []) {
    if (!Number(merged[day] || 0)) merged[day] = 1
  }
  return merged
}
