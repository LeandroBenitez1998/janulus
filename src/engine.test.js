import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import { diffDictation } from './listening.js'
import { reviewItem } from './srs.js'

const WASM_PATH = resolve(import.meta.dir, 'engine/janulus_engine.wasm')

beforeAll(async () => {
  await initEngine(readFileSync(WASM_PATH))
})
const enc = new TextEncoder()
const dec = new TextDecoder()

async function loadRawWasm() {
  const bytes = readFileSync(WASM_PATH)
  const { instance } = await WebAssembly.instantiate(bytes, {})
  const e = instance.exports
  if (typeof e.__wasm_call_ctors === 'function') e.__wasm_call_ctors()
  return e
}

function callWasm(e, fnName, payload) {
  const input = enc.encode(JSON.stringify(payload))
  const inLen = Math.max(input.length, 1)
  const inPtr = e.blood_alloc(inLen, 1) >>> 0
  let outCap = 1 << 18
  let outPtr = e.blood_alloc(outCap, 1) >>> 0
  try {
    new Uint8Array(e.memory.buffer, inPtr, input.length).set(input)
    let needed = e[fnName](inPtr, input.length, outPtr, outCap)
    if (needed > outCap) {
      e.blood_free(outPtr, outCap)
      outCap = needed
      outPtr = e.blood_alloc(outCap, 1) >>> 0
      needed = e[fnName](inPtr, input.length, outPtr, outCap)
    }
    return JSON.parse(dec.decode(new Uint8Array(e.memory.buffer, outPtr, needed)))
  } finally {
    e.blood_free(outPtr, outCap)
    e.blood_free(inPtr, inLen)
  }
}

describe('Blood 0.0.26 WASM engine v0.6.0 parity', () => {
  test('exports full v0.3 ABI and filters blank rows with truncation metadata', async () => {
    const e = await loadRawWasm()
    expect(typeof e.janulus_generate).toBe('function')
    expect(typeof e.janulus_generate_v2).toBe('function')
    expect(typeof e.janulus_diff).toBe('function')
    expect(typeof e.janulus_srs_next).toBe('function')
    expect(typeof e.janulus_strands).toBe('function')
    expect(typeof e.janulus_coach).toBe('function')
    expect(typeof e.janulus_game).toBe('function')
    expect(typeof e.janulus_srs).toBe('function')
    expect(typeof e.janulus_listening).toBe('function')
    expect(typeof e.janulus_voices).toBe('function')
    expect(typeof e.janulus_science).toBe('function')
    expect(typeof e.janulus_exams).toBe('function')
    expect(typeof e.janulus_format).toBe('function')
    expect(typeof e.janulus_tutor).toBe('function')

    const plan = callWasm(e, 'janulus_generate_v2', {
      subjects: [
        { text: 'she', es: 'ella', first: false, third: true },
        { text: '   ', es: '', first: false, third: false },
      ],
      patterns: [
        {
          text: 'want to',
          first: 'want to',
          third: 'wants to',
          neg: "don't want to",
          neg_first: "don't want to",
          neg_third: "doesn't want to",
          q_aux: 'Do',
          q_aux_first: 'Do',
          q_aux_third: 'Does',
          q_verb: 'want to',
          es: 'querer',
          level: 'A1',
          tense: 'present_simple',
          topic_id: 'A1-T3',
        },
      ],
      actions: [{ text: 'learn English', es: 'aprender inglés' }],
      polarities: ['aff', 'neg', 'q'],
    })
    expect(plan.count).toBe(3)
    expect(plan.total_possible).toBe(3)
    expect(plan.truncated).toBe(false)
    expect(plan.phrases[1].es).toBe('ella · no querer · aprender inglés')
    expect(plan.phrases[2].es).toBe('¿ella · querer · aprender inglés?')
  })

  test('janulus_diff matches JS diffDictation identically', async () => {
    const e = await loadRawWasm()
    const pairs = [
      ["She doesn\u2019t want to go.", "she doesn't want to go"],
      ['She want go home', 'She wants to go home'],
      ['I like coffee very much', 'I like tea'],
    ]
    for (const [attempt, target] of pairs) {
      const wasm = callWasm(e, 'janulus_diff', { attempt, target })
      const js = diffDictation(attempt, target)
      expect(wasm.exact).toBe(js.exact)
      expect(wasm.accuracy).toBe(js.accuracy)
      expect(wasm.missed).toEqual(js.missed)
      expect(wasm.tokens).toEqual(js.tokens)
    }
  })

  test('janulus_srs_next matches JS SM-2 scheduler invariants', async () => {
    const e = await loadRawWasm()
    const now = 1_700_000_000_000
    const DAY = 86_400_000

    const cases = [
      { prev: null, grade: 'good', at: now },
      { prev: { reps: 1, lapses: 0, intervalDays: 1, ease: 2.5, dueAt: now + DAY }, grade: 'good', at: now + DAY },
      { prev: { reps: 2, lapses: 0, intervalDays: 3, ease: 2.5, dueAt: now + 4 * DAY }, grade: 'good', at: now + 10 * DAY },
      { prev: { reps: 2, lapses: 2, intervalDays: 3, ease: 1.35, dueAt: now }, grade: 'again', at: now },
      { prev: { reps: 1, lapses: 0, intervalDays: 1, ease: 2.5, dueAt: now + DAY }, grade: 'easy', at: now + DAY },
    ]
    for (const c of cases) {
      const base = c.prev || { reps: 0, lapses: 0, intervalDays: 0, ease: 2.5, dueAt: 0 }
      const wasm = callWasm(e, 'janulus_srs_next', {
        reps: base.reps,
        lapses: base.lapses,
        interval_days: base.intervalDays,
        ease: base.ease,
        due_at: base.dueAt,
        now_ms: c.at,
        grade: c.grade,
      })
      const js = reviewItem(c.prev ? { k: { ...c.prev, kind: 'phrase', status: 'learning' } } : {}, 'k', c.grade, {}, 'phrase', c.at).k
      expect(wasm.status).toBe(js.status)
      expect(wasm.reps).toBe(js.reps)
      expect(wasm.lapses).toBe(js.lapses)
      expect(wasm.interval_days).toBe(js.intervalDays)
      expect(wasm.ease).toBeCloseTo(js.ease, 6)
    }
  })
})
