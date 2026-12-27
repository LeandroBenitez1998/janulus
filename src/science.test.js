import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import {
  getDueItems,
  getLeechItems,
  getRetentionStats,
  interleaveItems,
  isLeech,
  previewIntervals,
  reviewItem,
} from './srs.js'
import {
  buildClozePrompt,
  checkClozeAttempt,
  computeWorkbookProgress,
  detectL1Trap,
  PLACEMENT_ITEMS,
  scorePlacement,
} from './science.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

const NOW = 1_700_000_000_000
const DAY = 24 * 60 * 60 * 1000

describe('scientific SRS upgrades', () => {
  test('previewIntervals returns exact formatted labels', () => {
    const p0 = previewIntervals(null, NOW)
    expect(p0).toEqual({ again: '10 min', good: '1 día', easy: '2 días' })

    const s1 = reviewItem({}, 'phrase:hi', 'good', {}, 'phrase', NOW)
    const p1 = previewIntervals(s1['phrase:hi'], NOW + DAY)
    expect(p1).toEqual({ again: '10 min', good: '3 días', easy: '4 días' })
  })

  test('detects leeches after 3 lapses and computes real retention rate', () => {
    let srs = {}
    srs = reviewItem(srs, 'phrase:a', 'again', {}, 'phrase', NOW)
    srs = reviewItem(srs, 'phrase:a', 'again', {}, 'phrase', NOW + 1000)
    expect(isLeech(srs['phrase:a'])).toBe(false)
    srs = reviewItem(srs, 'phrase:a', 'again', {}, 'phrase', NOW + 2000)
    expect(isLeech(srs['phrase:a'])).toBe(true)
    expect(getLeechItems(srs).length).toBe(1)

    srs = reviewItem(srs, 'phrase:b', 'good', {}, 'phrase', NOW)
    const stats = getRetentionStats(srs)
    expect(stats.totalAttempts).toBe(4)
    expect(stats.totalCorrect).toBe(1)
    expect(stats.retentionPct).toBe(25)
    expect(stats.leechCount).toBe(1)
  })

  test('overdue successful recall receives spacing-effect interval bonus', () => {
    let srs = {}
    srs = reviewItem(srs, 'phrase:x', 'good', {}, 'phrase', NOW) // 1d
    srs = reviewItem(srs, 'phrase:x', 'good', {}, 'phrase', NOW + DAY) // 3d
    const onTime = reviewItem(srs, 'phrase:x', 'good', {}, 'phrase', NOW + 4 * DAY)['phrase:x'].intervalDays
    const late = reviewItem(srs, 'phrase:x', 'good', {}, 'phrase', NOW + 10 * DAY)['phrase:x'].intervalDays
    expect(late).toBeGreaterThan(onTime)
  })

  test('interleaveItems mixes SRS kinds round-robin', () => {
    const due = getDueItems(
      {
        'phrase:1': { kind: 'phrase', status: 'learning', dueAt: NOW - 10, lapses: 0 },
        'phrase:2': { kind: 'phrase', status: 'learning', dueAt: NOW - 9, lapses: 0 },
        'vocab:1': { kind: 'vocab', status: 'learning', dueAt: NOW - 8, lapses: 0 },
        'wb:1': { kind: 'wb', status: 'learning', dueAt: NOW - 7, lapses: 0 },
      },
      null,
      NOW,
    )
    const mixed = interleaveItems(due)
    expect(mixed.map((i) => i.kind)).toEqual(['phrase', 'vocab', 'wb', 'phrase'])
  })
})

describe('SLA science helpers', () => {
  test('buildClozePrompt masks pattern cleanly for aff and questions', () => {
    const aff = buildClozePrompt({
      polarity: 'aff',
      s_text: 'she',
      m_text: 'wants to',
      a_text: 'learn English',
      text: 'she wants to learn English',
    })
    expect(aff.answer).toBe('wants to')
    expect(checkClozeAttempt('wants to', aff).exact).toBe(true)
    expect(checkClozeAttempt('want to', aff).exact).toBe(false)

    const q = buildClozePrompt({
      polarity: 'q',
      s_text: 'she',
      m_text: 'Does … want to',
      a_text: 'learn English',
      text: 'Does she want to learn English?',
    })
    expect(q.isQuestion).toBe(true)
    expect(checkClozeAttempt('Does she want to', q).exact).toBe(true)
  })

  test('detectL1Trap surfaces Spanish-interference guidance without false positives', () => {
    const aff = detectL1Trap('she wants to go to the store')
    expect(aff?.title).toContain('want to')
    const neg = detectL1Trap("she doesn't want to go")
    expect(neg?.title).toContain('Negación')
    const q = detectL1Trap('Does she want to go?')
    expect(q?.title).toContain('Pregunta con does')
    expect(detectL1Trap('I drink more water every day')).toBeNull()
    expect(detectL1Trap('it is more faster')).not.toBeNull()
    expect(detectL1Trap('hello world')).toBeNull()
  })

  test('scorePlacement recommends the lowest non-mastered CEFR level', () => {
    const answers = {}
    for (const item of PLACEMENT_ITEMS) {
      if (item.level === 'A1' || item.level === 'A2') answers[item.id] = item.answer
      else answers[item.id] = (item.answer + 1) % 4
    }
    const res = scorePlacement(answers)
    expect(res.recommended).toBe('B1')
    expect(res.totalCorrect).toBe(6)
    expect(res.byLevel.A1.correct).toBe(3)
    expect(res.byLevel.B1.correct).toBe(0)
  })

  test('computeWorkbookProgress tracks sub-items and open exercises', () => {
    const wbTopic = {
      id: 'A1-T1',
      exercises: [
        { id: 'e1', items: [{ label: 'a', answer: 'am' }, { label: 'b', answer: 'is' }] },
        { id: 'e2', items: [] },
      ],
    }
    const srs = {
      'wb:e1:a': { status: 'known' },
      'wb:e2:open': { status: 'learning' },
    }
    const p = computeWorkbookProgress(wbTopic, srs)
    expect(p).toEqual({ total: 3, completed: 2, mastered: 1, pct: 67, isComplete: false })
    const done = computeWorkbookProgress(wbTopic, { ...srs, 'wb:e1:b': { status: 'known' } })
    expect(done.isComplete).toBe(true)
    expect(done.pct).toBe(100)
  })
})
