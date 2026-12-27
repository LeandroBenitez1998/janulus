import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import {
  buildGlobalRoadmapSteps,
  buildLearnerSnapshot,
  buildQuickPrompts,
  buildSectionGuidance,
  buildTutorSystemPrompt,
  detectReplyLang,
} from './tutorContext.js'
import { addStrandSeconds, createEmptyStrandsState } from './strands.js'
import { todayKey } from './coach.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('Prof. Julian context-aware tutor helpers', () => {
  test('buildLearnerSnapshot gathers real stats without inventing missing data', () => {
    const day = todayKey()
    let strandsState = createEmptyStrandsState()
    strandsState = addStrandSeconds(strandsState, 'input', 30, day, 1000)

    const snap = buildLearnerSnapshot({
      activeLevel: 'A2',
      curriculum: { topics: { 'A2-T1': { id: 'A2-T1', title: 'Past Tenses' } } },
      lastTopicId: 'A2-T1',
      srs: {
        'wb:e1:a': { kind: 'wb', status: 'known', reps: 2, lapses: 0, attempts: 2, correctCount: 2, intervalDays: 3, dueAt: Date.now() + 999999 },
      },
      strandsState,
      coachState: { activity: { [day]: 4 }, doneBlocks: { [day]: ['b1'] } },
      game: { xp: 120 },
      streak: 3,
      errorLog: [{ heard: 'I want buy', better: 'I want to buy', whyEs: 'Falta "to"', source: 'roleplay' }],
      examHistory: { 'a1-final': { attempts: 1, bestBand: 5.5, lastBand: 5.5, passed: true } },
      placement: { recommended: 'A2', pct: 47 },
    })

    expect(snap.activeLevel).toBe('A2')
    expect(snap.topicTitle).toBe('Past Tenses')
    expect(snap.streak).toBe(3)
    expect(snap.doneBlocks).toBe(1)
    expect(snap.wbMastered).toBe(1)
    expect(snap.retentionPct).toBe(100)
    expect(snap.examsTaken).toBe(1)
    expect(snap.bestExamBand).toBe(5.5)
    expect(snap.recentErrors.length).toBe(1)
    expect(snap.weakestStrand).not.toBeNull()
  })

  test('buildTutorSystemPrompt honors bilingual, es, and en modes and embeds real stats', () => {
    const snap = buildLearnerSnapshot({
      activeLevel: 'A1',
      lastTopicId: 'A1-T3',
      curriculum: { topics: { 'A1-T3': { id: 'A1-T3', title: 'Presente' } } },
      streak: 2,
    })
    const esPrompt = buildTutorSystemPrompt({ snapshot: snap, langMode: 'es' })
    expect(esPrompt).toContain('Spanish')
    expect(esPrompt).toContain('A1-T3 — Presente')
    expect(esPrompt).toContain('NEVER invent scores')

    const enPrompt = buildTutorSystemPrompt({ snapshot: snap, langMode: 'en' })
    expect(enPrompt).toContain('ONLY in clear English')
  })

  test('buildQuickPrompts adapts to topic and recent errors', () => {
    const prompts = buildQuickPrompts({
      activeLevel: 'A2',
      topicId: 'A2-T1',
      topicTitle: 'Past Tenses',
      recentErrors: [{ heard: 'didn\'t went', better: 'didn\'t go' }],
    })
    expect(prompts.length).toBe(4)
    expect(prompts.some((p) => p.label.includes('A2-T1'))).toBe(true)
    expect(prompts.some((p) => p.id === 'error')).toBe(true)
  })

  test('detectReplyLang distinguishes Spanish coaching from English replies', () => {
    expect(detectReplyLang('¡Muy bien! Hoy hiciste 4 repeticiones y tu error más común fue omitir "to".')).toBe('es')
    expect(detectReplyLang('Great job! Try saying: I want to buy a coffee.', 'en')).toBe('en')
  })

  test('buildSectionGuidance adapts advice to active tab and real learner stats', () => {
    const dueGuide = buildSectionGuidance({
      tab: 'today',
      snapshot: { srsDue: 5, weakestStrand: 'Input comprensible' },
    })
    expect(dueGuide.actionTab).toBe('practice')
    expect(dueGuide.urgent).toBe(true)

    const clipGuide = buildSectionGuidance({
      tab: 'listening',
      subMode: 'clips',
      snapshot: { srsDue: 0 },
    })
    expect(clipGuide.body).toContain('Extr@ English')
    expect(clipGuide.actionTab).toBe('speaking')
  })

  test('buildGlobalRoadmapSteps prioritizes SRS, weak strands, and unattempted exams', () => {
    const steps = buildGlobalRoadmapSteps({
      activeLevel: 'A2',
      topicId: 'A2-T1',
      srsDue: 3,
      wbTracked: 0,
      examsTaken: 0,
      recentErrors: [{ heard: 'I want buy', better: 'I want to buy' }],
      strandsBreakdown: [{ id: 'input', pct: 0 }],
    })
    expect(steps.length).toBe(4)
    expect(steps[0].tab).toBe('practice')
    expect(steps.some((s) => s.tab === 'listening')).toBe(true)
    expect(steps.some((s) => s.tab === 'study')).toBe(true)
  })
})
