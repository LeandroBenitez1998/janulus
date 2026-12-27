import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import {
  buildDailyPlan,
  computeStreak,
  getLastSevenDays,
  getLocalBriefing,
  recordDailyActivity,
  todayKey,
  toggleBlockDone,
} from './coach.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('coach engine', () => {
  test('computeStreak counts consecutive active days including ending yesterday', () => {
    const now = new Date(2026, 11, 24, 12, 0, 0)
    const activity = {
      '2026-12-23': 6,
      '2026-12-22': 10,
      '2026-12-21': 4,
      '2026-12-19': 8,
    }
    expect(computeStreak(activity, now)).toBe(3)
    const updated = recordDailyActivity({ activity, doneBlocks: {} }, 2, now)
    expect(updated.activity[todayKey(now)]).toBe(2)
    expect(computeStreak(updated.activity, now)).toBe(4)
  })

  test('getLastSevenDays returns 7 chronological slots ending today', () => {
    const now = new Date(2026, 11, 24, 12, 0, 0)
    const days = getLastSevenDays({ '2026-12-24': 18 }, now)
    expect(days.length).toBe(7)
    expect(days[6].isToday).toBe(true)
    expect(days[6].count).toBe(18)
    expect(days[6].level).toBe(3)
    expect(days[0].count).toBe(0)
  })

  test('buildDailyPlan prioritizes due SRS items, recent errors and toggles block completion', () => {
    const now = new Date(2026, 11, 24, 12, 0, 0)
    const curriculum = {
      levels: { B1: { topicIds: ['B1-T7'] } },
      topics: { 'B1-T7': { id: 'B1-T7', level: 'B1', title: 'Comparativos', exerciseCount: 10 } },
    }
    const srs = {
      'phrase:test': { kind: 'phrase', status: 'learning', dueAt: now.getTime() - 1000 },
    }
    let coachState = { activity: { '2026-12-24': 5 }, doneBlocks: {}, dailyGoal: 15, sessionMode: 'express' }
    coachState = toggleBlockDone(coachState, 'srs', now)

    const plan = buildDailyPlan({
      activeLevel: 'B1',
      curriculum,
      lastTopicId: 'B1-T7',
      srs,
      errorLog: [{ better: 'I want to go', whyEs: 'falta to' }],
      coachState,
      now,
    })

    expect(plan.blocks.length).toBe(4)
    expect(plan.blocks[0].done).toBe(true)
    expect(plan.blocks[0].title).toContain('1 vencidos')
    expect(plan.blocks[3].reason).toContain('I want to go')
    expect(plan.completedCount).toBe(1)
    expect(plan.goalPct).toBe(33)
    expect(plan.totalMinutes).toBe(18)
    expect(getLocalBriefing(plan)).toContain('1 repaso')

    const deep = buildDailyPlan({
      activeLevel: 'B1',
      curriculum,
      lastTopicId: 'B1-T7',
      srs,
      coachState: { ...coachState, sessionMode: 'deep' },
      now,
    })
    expect(deep.totalMinutes).toBe(60)

    const immersion = buildDailyPlan({
      activeLevel: 'B1',
      curriculum,
      lastTopicId: 'B1-T7',
      srs,
      coachState: { ...coachState, sessionMode: 'immersion' },
      now,
    })
    expect(immersion.totalMinutes).toBe(120)
  })
})
