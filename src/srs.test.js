import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import { checkAnswer } from './data.js'
import {
  enrollItem,
  getDueItems,
  getSrsSummary,
  migrateLegacyProgress,
  normalizeLegacyGloss,
  overrideLastFailure,
  phraseKey,
  reviewItem,
  suggestGrade,
} from './srs.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

const DAY = 24 * 60 * 60 * 1000

describe('srs scheduler', () => {
  test('migrates legacy progress.v1 entries without losing known status', () => {
    const now = 1_700_000_000_000
    const migrated = migrateLegacyProgress(
      {
        'I want to learn English': { status: 'known', seen: 2, at: now - 5 * DAY },
        'She can cook dinner': { status: 'learning', seen: 1, at: now - DAY },
      },
      now,
    )
    expect(migrated[phraseKey('I want to learn English')].status).toBe('known')
    expect(migrated[phraseKey('I want to learn English')].intervalDays).toBe(3)
    expect(migrated[phraseKey('She can cook dinner')].status).toBe('learning')
    expect(getDueItems(migrated, 'phrase', now).length).toBe(2)
  })

  test('schedules again / good / easy intervals cleanly', () => {
    const t0 = 1_700_000_000_000
    let state = {}
    state = reviewItem(state, 'phrase:a', 'good', { text: 'a' }, 'phrase', t0)
    expect(state['phrase:a'].intervalDays).toBe(1)
    expect(state['phrase:a'].status).toBe('learning')

    state = reviewItem(state, 'phrase:a', 'good', {}, 'phrase', t0 + DAY)
    expect(state['phrase:a'].intervalDays).toBe(3)
    expect(state['phrase:a'].status).toBe('known')

    state = reviewItem(state, 'phrase:a', 'easy', {}, 'phrase', t0 + 4 * DAY)
    expect(state['phrase:a'].intervalDays).toBeGreaterThan(3)
    expect(state['phrase:a'].ease).toBeGreaterThan(2.5)

    state = reviewItem(state, 'phrase:a', 'again', {}, 'phrase', t0 + 10 * DAY)
    expect(state['phrase:a'].intervalDays).toBe(0)
    expect(state['phrase:a'].lapses).toBe(1)
    expect(state['phrase:a'].status).toBe('learning')
  })

  test('enrollItem creates a due vocab item and summary counts by kind', () => {
    const now = 1_700_000_000_000
    const s = enrollItem({}, 'vocab:V-1-001', 'vocab', { term: 'red' }, now)
    const summary = getSrsSummary(s, now)
    expect(summary.dueTotal).toBe(1)
    expect(summary.byKind.vocab.due).toBe(1)
    expect(summary.byKind.phrase.total).toBe(0)
  })
  test('overrideLastFailure reverts preceding lapse without inflating attempts', () => {
    const now = 1_700_000_000_000
    let s = reviewItem({}, 'wb:e1:a', 'again', {}, 'wb', now)
    expect(s['wb:e1:a'].attempts).toBe(1)
    expect(s['wb:e1:a'].lapses).toBe(1)
    s = overrideLastFailure(s, 'wb:e1:a', {}, 'wb', now + 5000)
    expect(s['wb:e1:a'].attempts).toBe(1)
    expect(s['wb:e1:a'].correctCount).toBe(1)
    expect(s['wb:e1:a'].lapses).toBe(0)
  })
})

describe('checkAnswer', () => {
  test('matches normalized punctuation, curly quotes and slash alternatives', () => {
    expect(checkAnswer("I'd rather stay home", 'I’d rather stay home.').match).toBe(true)
    expect(checkAnswer('taking', 'to take / taking').match).toBe(true)
    expect(checkAnswer('wrong answer', 'to take / taking').match).toBe(false)
    expect(checkAnswer('   ', 'hello').empty).toBe(true)
  })

  test('accepts dash variants and spaces as the separator between paired parts', () => {
    expect(checkAnswer('live - vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live – vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live — vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live ‐ vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live ‑ vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live − vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live-vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('live   -   vivimos', 'live – vivimos').match).toBe(true)
    expect(checkAnswer('like gusta', 'like – gusta').match).toBe(true)
    expect(checkAnswer('work -  trabajas', 'work – trabajas').match).toBe(true)
  })

  test('ignores accents in answers', () => {
    expect(checkAnswer('ingles', 'inglés').match).toBe(true)
    expect(checkAnswer('ingles', 'Inglés').match).toBe(true)
  })

  test('accepts parenthetical endings with or without the suffix', () => {
    expect(checkAnswer('profesora', 'profesor(a)').match).toBe(true)
    expect(checkAnswer('profesor', 'profesor(a)').match).toBe(true)
    expect(checkAnswer('teacher profesora', 'teacher – profesor(a)').match).toBe(true)
    expect(checkAnswer('profesores', 'profesor(a)').match).toBe(false)
  })

  test('still rejects missing parts or misspellings in paired answers', () => {
    expect(checkAnswer('reads', 'reads – lee').match).toBe(false)
    expect(checkAnswer('playjuega', 'play – juegan').match).toBe(false)
    expect(checkAnswer('live – vivo', 'live – vivimos').match).toBe(false)
  })
})

describe('gloss normalization & grade suggestion', () => {
  test('normalizeLegacyGloss rewrites old negative and question SRS glosses', () => {
    expect(normalizeLegacyGloss('− · él · necesitar · ahorrar algo de dinero')).toBe(
      'él · no necesitar · ahorrar algo de dinero',
    )
    expect(normalizeLegacyGloss('? · ella · deber · aprender inglés')).toBe(
      '¿ella · deber · aprender inglés?',
    )
    expect(normalizeLegacyGloss('él · no necesitar · ahorrar')).toBe(
      'él · no necesitar · ahorrar',
    )
  })

  test('suggestGrade maps recall accuracy to again / good / easy', () => {
    expect(suggestGrade(null)).toBeNull()
    expect(suggestGrade({ empty: true, accuracy: 0 })).toBeNull()
    expect(suggestGrade({ empty: false, exact: false, accuracy: 62 })).toBe('again')
    expect(suggestGrade({ empty: false, exact: false, accuracy: 88 })).toBe('good')
    expect(suggestGrade({ empty: false, exact: true, accuracy: 100 })).toBe('easy')
  })
})
