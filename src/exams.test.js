import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import {
  combineBand,
  evaluateExamPass,
  formatTimer,
  parseIeltsEvalJson,
  scoreObjectiveSection,
  scoreTextHeuristic,
  STAGE_EXAMS,
} from './exams.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('timed IELTS stage exams', () => {
  test('scores objective reading + grammar items and maps to band', () => {
    const exam = STAGE_EXAMS[0]
    const answers = {}
    for (const q of [...exam.reading.questions, ...exam.grammar]) {
      answers[q.id] = q.answer
    }
    const res = scoreObjectiveSection(exam, answers)
    expect(res.pct).toBe(100)
    expect(res.band).toBe(8.5)
    expect(res.correct).toBe(res.total)
  })

  test('heuristic writing rubric rewards length and academic connectors', () => {
    const shortRes = scoreTextHeuristic('I like English.', 60, 120)
    expect(shortRes.band).toBe(2.5)

    const goodText =
      'Working from home has become common because it offers greater flexibility. However, some managers argue that teams communicate less effectively online. For example, quick questions often take longer to answer. Nevertheless, although remote work creates challenges, I believe hybrid schedules provide a balanced solution that improves both productivity and wellbeing.'
    const goodRes = scoreTextHeuristic(goodText, 40, 120)
    expect(goodRes.band).toBeGreaterThanOrEqual(6.0)
    expect(goodRes.connectorHits.length).toBeGreaterThanOrEqual(3)
  })

  test('parseIeltsEvalJson handles fenced JSON and falls back cleanly', () => {
    const fallback = scoreTextHeuristic('Some sample text with enough words to evaluate fairly well.', 10, 60)
    const parsed = parseIeltsEvalJson(
      '```json\n{"taskAchievement":6.5,"coherence":6,"lexical":6.5,"grammar":6,"band":6.5,"summaryEs":"Buen trabajo","corrections":[{"original":"I want go","better":"I want to go","whyEs":"falta to"}]}\n```',
      fallback,
    )
    expect(parsed.source).toBe('ollama')
    expect(parsed.band).toBe(6.5)
    expect(parsed.corrections.length).toBe(1)

    const broken = parseIeltsEvalJson('not json', fallback)
    expect(broken.source).toBe('local')
  })

  test('formats timer and combines band score cleanly', () => {
    expect(formatTimer(725)).toBe('12:05')
    expect(formatTimer(0)).toBe('00:00')
    expect(combineBand(7.0, 6.0)).toBe(6.5)
  })

  test('evaluateExamPass enforces strict per-section minimum floor on finals', () => {
    const finalB1 = STAGE_EXAMS.find((e) => e.id === 'stage-b1')
    // Overall 6.0 meets target, but productive 4.0 fails minSectionBand 5.0
    const failFloor = evaluateExamPass(finalB1, 8.5, 4.0)
    expect(failFloor.overallBand).toBe(6.0)
    expect(failFloor.meetsFloor).toBe(false)
    expect(failFloor.passed).toBe(false)
    expect(failFloor.weakSection).toBe('Writing & Speaking')

    const passBoth = evaluateExamPass(finalB1, 6.5, 5.5)
    expect(passBoth.passed).toBe(true)
  })
})
