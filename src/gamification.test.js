import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS,
  applyGameEvent,
  applyStreakFreezeIfNeeded,
  claimDailyChest,
  claimQuestReward,
  DAILY_CHEST_XP,
  emptyGameState,
  getComboMultiplier,
  getDailyQuests,
  getLevelInfo,
  levelThreshold,
  mergeActivityWithFreezes,
} from './gamification.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

const DAY = new Date('2026-12-24T12:00:00')

describe('gamification engine', () => {
  test('level thresholds and ranks progress smoothly', () => {
    expect(levelThreshold(1)).toBe(0)
    expect(levelThreshold(2)).toBe(100)
    expect(levelThreshold(3)).toBe(250)
    expect(getLevelInfo(0)).toMatchObject({ level: 1, rank: 'Aprendiz', pct: 0 })
    expect(getLevelInfo(50)).toMatchObject({ level: 1, intoLevel: 50, pct: 50 })
    expect(getLevelInfo(100)).toMatchObject({ level: 2, rank: 'Aprendiz', intoLevel: 0 })
    expect(getLevelInfo(250)).toMatchObject({ level: 3, rank: 'Explorador' })
  })

  test('combo multiplier scales at 5 and 10 and resets on again', () => {
    expect(getComboMultiplier(0)).toBe(1)
    expect(getComboMultiplier(4)).toBe(1)
    expect(getComboMultiplier(5)).toBe(1.5)
    expect(getComboMultiplier(10)).toBe(2)

    let state = emptyGameState()
    let lastReward = null
    for (let i = 0; i < 5; i += 1) {
      const res = applyGameEvent(state, { type: 'phrase:good' }, { now: DAY })
      state = res.state
      lastReward = res.reward
    }
    expect(state.combo).toBe(5)
    expect(lastReward.multiplier).toBe(1.5)
    expect(lastReward.xpGained).toBe(15)
    expect(lastReward.comboMilestone).toBe(5)
    expect(state.unlockedAchievements).toContain('combo_5')

    const miss = applyGameEvent(state, { type: 'phrase:again' }, { now: DAY })
    expect(miss.state.combo).toBe(0)
    expect(miss.reward.comboBroken).toBe(true)
    expect(miss.reward.xpGained).toBe(2)
  })

  test('block bonus cannot be farmed twice on the same day', () => {
    const first = applyGameEvent(emptyGameState(), { type: 'block:complete', blockId: 'srs' }, { now: DAY })
    expect(first.reward.xpGained).toBe(30)
    const second = applyGameEvent(first.state, { type: 'block:complete', blockId: 'srs' }, { now: DAY })
    expect(second.reward.xpGained).toBe(0)
    expect(second.reward.duplicate).toBe(true)
  })

  test('daily quests unlock chest and award XP + streak freeze', () => {
    let state = emptyGameState()
    for (let i = 0; i < 5; i += 1) {
      state = applyGameEvent(state, { type: 'phrase:good' }, { now: DAY }).state
    }
    for (let i = 0; i < 3; i += 1) {
      state = applyGameEvent(state, { type: 'listening:good' }, { now: DAY }).state
    }
    for (let i = 0; i < 3; i += 1) {
      state = applyGameEvent(state, { type: 'wb:correct' }, { now: DAY }).state
    }

    const q = getDailyQuests(state, DAY)
    expect(q.allDone).toBe(true)
    expect(q.chestReady).toBe(true)

    const claimedQ = claimQuestReward(state, 'practice_5', { now: DAY })
    expect(claimedQ.reward.xpGained).toBe(25)
    const doubleQ = claimQuestReward(claimedQ.state, 'practice_5', { now: DAY })
    expect(doubleQ.reward.xpGained).toBe(0)

    const chest = claimDailyChest(claimedQ.state, { now: DAY })
    expect(chest.reward.xpGained).toBe(DAILY_CHEST_XP)
    expect(chest.reward.chestOpened).toBe(true)
    expect(chest.state.totals.chests).toBe(1)
    expect(chest.state.unlockedAchievements).toContain('chest_1')
  })

  test('streak freeze protects a single missed day', () => {
    const base = { ...emptyGameState(), freezes: 1 }
    const activity = { '2026-12-22': 5 } // missed 2026-12-23
    const res = applyStreakFreezeIfNeeded(base, activity, DAY)
    expect(res.used).toBe(true)
    expect(res.frozenDay).toBe('2026-12-23')
    expect(res.state.freezes).toBe(0)
    const merged = mergeActivityWithFreezes(activity, res.state.frozenDays)
    expect(merged['2026-12-23']).toBe(1)
  })

  test('unlocks editorial achievements across all 6 categories', () => {
    expect(ACHIEVEMENTS.length).toBe(30)
    expect(ACHIEVEMENT_CATEGORIES.length).toBe(7)
    let state = emptyGameState()
    for (let i = 0; i < 10; i += 1) {
      state = applyGameEvent(state, { type: 'phrase:good' }, { now: DAY }).state
    }
    expect(state.unlockedAchievements).toContain('practice_10')
    for (let i = 0; i < 5; i += 1) {
      state = applyGameEvent(state, { type: 'listening:good' }, { now: DAY }).state
    }
    expect(state.unlockedAchievements).toContain('listen_5')
    for (let i = 0; i < 10; i += 1) {
      state = applyGameEvent(state, { type: 'wb:correct' }, { now: DAY }).state
    }
    expect(state.unlockedAchievements).toContain('wb_10')
    state = applyGameEvent(state, { type: 'exam:complete', empty: false }, { now: DAY }).state
    expect(state.unlockedAchievements).toContain('exam_1')
  })
})
