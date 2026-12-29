import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beginActiveCapture, hasActiveCapture } from './activeCapture.js'
import { initEngine } from './engine.js'
import {
  addStrandSeconds,
  computeFourStrandsFromTime,
  computePercentages,
  createEmptyStrandsState,
  formatStrandDuration,
  getStrandDailyTargets,
  MAX_TICK_SECONDS,
  resolveActiveStrand,
} from './strands.js'
import { applyGameEvent, emptyGameState } from './gamification.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('real-time Paul Nation Four Strands', () => {
  test('resolveActiveStrand maps every real view and excludes meta tabs', () => {
    expect(resolveActiveStrand({ tab: 'today' })).toBeNull()
    expect(resolveActiveStrand({ tab: 'docs' })).toBeNull()
    expect(resolveActiveStrand({ tab: 'matrix' })).toBeNull()
    expect(resolveActiveStrand({ tab: 'progress' })).toBeNull()
    expect(resolveActiveStrand({ tab: 'exams', examActivity: null })).toBeNull()

    expect(resolveActiveStrand({ tab: 'practice', practiceMode: 'recall' })).toBe('output')
    expect(resolveActiveStrand({ tab: 'practice', practiceMode: 'cloze' })).toBe('focus')
    expect(resolveActiveStrand({ tab: 'practice', practiceMode: 'read' })).toBe('fluency')

    expect(resolveActiveStrand({ tab: 'listening', listeningMode: 'dictation' })).toBe('input')
    expect(resolveActiveStrand({ tab: 'listening', listeningMode: 'ielts-audio' })).toBe('input')
    expect(resolveActiveStrand({ tab: 'listening', listeningMode: 'clips' })).toBe('input')
    expect(resolveActiveStrand({ tab: 'listening', listeningMode: 'shadowing' })).toBe('fluency')

    expect(resolveActiveStrand({ tab: 'speaking', speakingMode: 'roleplay' })).toBe('output')
    expect(resolveActiveStrand({ tab: 'speaking', speakingMode: 'retell' })).toBe('output')
    expect(resolveActiveStrand({ tab: 'speaking', speakingMode: 'ielts-models' })).toBe('input')
    expect(resolveActiveStrand({ tab: 'speaking', speakingMode: 'errors' })).toBe('focus')

    expect(resolveActiveStrand({ tab: 'study', studySubtab: 'grammar' })).toBe('focus')
    expect(resolveActiveStrand({ tab: 'study', studySubtab: 'workbook' })).toBe('focus')
    expect(resolveActiveStrand({ tab: 'study', studySubtab: 'vocab' })).toBe('focus')

    expect(resolveActiveStrand({ tab: 'exams', examActivity: 'listening' })).toBe('input')
    expect(resolveActiveStrand({ tab: 'exams', examActivity: 'reading' })).toBe('input')
    expect(resolveActiveStrand({ tab: 'exams', examActivity: 'writing' })).toBe('output')
    expect(resolveActiveStrand({ tab: 'exams', examActivity: 'speaking' })).toBe('output')
  })

  test('addStrandSeconds clamps huge sleep spikes and tracks daily buckets', () => {
    let s = createEmptyStrandsState()
    s = addStrandSeconds(s, 'input', 120, '2026-12-27', 1000)
    expect(s.seconds.input).toBe(MAX_TICK_SECONDS)
    expect(s.daily['2026-12-27'].input).toBe(MAX_TICK_SECONDS)

    s = addStrandSeconds(s, 'focus', 15, '2026-12-27', 2000)
    s = addStrandSeconds(s, null, 10, '2026-12-27', 3000)
    s = addStrandSeconds(s, 'output', -5, '2026-12-27', 4000)
    expect(s.seconds).toEqual({ input: 30, output: 0, focus: 15, fluency: 0 })
  })

  test('computePercentages sums cleanly to 100 via largest remainder', () => {
    const p = computePercentages({ input: 1, output: 1, focus: 1, fluency: 0 })
    expect(p.input + p.output + p.focus + p.fluency).toBe(100)
    expect(computePercentages({ input: 0, output: 0, focus: 0, fluency: 0 })).toEqual({
      input: 0,
      output: 0,
      focus: 0,
      fluency: 0,
    })
  })

  test('computeFourStrandsFromTime supports all vs today scope and reports weakest strand', () => {
    let s = createEmptyStrandsState()
    s = addStrandSeconds(s, 'input', 30, '2026-12-26', 1000)
    s = addStrandSeconds(s, 'input', 30, '2026-12-27', 2000)
    s = addStrandSeconds(s, 'focus', 20, '2026-12-27', 3000)

    const all = computeFourStrandsFromTime(s, { scope: 'all', day: '2026-12-27' })
    expect(all.totalSeconds).toBe(80)
    expect(all.isRealTime).toBe(true)
    expect(all.strands.find((x) => x.id === 'input').pct).toBe(75)
    expect(all.strands.find((x) => x.id === 'focus').pct).toBe(25)
    expect(all.weakest.id).toBe('output')

    const today = computeFourStrandsFromTime(s, { scope: 'today', day: '2026-12-27' })
    expect(today.totalSeconds).toBe(50)
    expect(today.strands.find((x) => x.id === 'input').pct).toBe(60)
    expect(today.strands.find((x) => x.id === 'focus').pct).toBe(40)
  })

  test('formatStrandDuration formats seconds, minutes, and hours', () => {
    expect(formatStrandDuration(0)).toBe('0 min')
    expect(formatStrandDuration(45)).toBe('45 s')
    expect(formatStrandDuration(60)).toBe('1 min')
    expect(formatStrandDuration(3900)).toBe('1 h 05 min')
    expect(formatStrandDuration(7200)).toBe('2 h')
  })

  test('getStrandDailyTargets matches session mode daily totals', () => {
    const express = getStrandDailyTargets('express')
    expect(express.input + express.output + express.focus + express.fluency).toBe(18)

    const deep = getStrandDailyTargets('deep')
    expect(deep.input + deep.output + deep.focus + deep.fluency).toBe(60)

    const immersion = getStrandDailyTargets('immersion')
    expect(immersion.input + immersion.output + immersion.focus + immersion.fluency).toBe(120)
    expect(getStrandDailyTargets('unknown')).toEqual(deep)
  })

  test('exam:complete event does not falsely inflate totals.speaking or double-credit quests', () => {
    const start = emptyGameState()
    const readRes = applyGameEvent(start, { type: 'exam:complete', xp: 100, category: 'reading' })
    expect(readRes.reward.xpGained).toBe(100)
    expect(readRes.state.totals.speaking).toBe(0)
    expect(readRes.state.totals.exams).toBe(1)
    expect(readRes.state.totals.listening).toBe(0)
    expect(readRes.state.combo).toBe(0)

    const listRes = applyGameEvent(readRes.state, { type: 'exam:complete', xp: 40, category: 'listening' })
    expect(listRes.state.totals.exams).toBe(2)
    expect(listRes.state.totals.listening).toBe(1)
    expect(listRes.state.combo).toBe(0)

    const dayKey = Object.keys(listRes.state.daily)[0]
    expect(listRes.state.daily[dayKey].counts.active).toBe(1)
    expect(listRes.state.daily[dayKey].counts.listening).toBe(1)

    const enrollRes = applyGameEvent(listRes.state, { type: 'vocab:review' })
    expect(enrollRes.state.combo).toBe(0)
  })

  test('activeCapture tracks overlapping mic/recorder sessions idempotently', () => {
    expect(hasActiveCapture()).toBe(false)
    const releaseA = beginActiveCapture()
    const releaseB = beginActiveCapture()
    expect(hasActiveCapture()).toBe(true)
    releaseA()
    releaseA()
    expect(hasActiveCapture()).toBe(true)
    releaseB()
    expect(hasActiveCapture()).toBe(false)
  })
})
