import { describe, expect, test } from 'bun:test'
import {
  buildAutoMistakeMessages,
  buildRoleplaySystem,
  parseAutoMistakeJson,
  parseFeedbackJson,
  pickDefaultModel,
} from './ollama.js'

describe('ollama helpers', () => {
  test('pickDefaultModel prefers saved, then qwen3.5:0.8b and gemma4 tags', () => {
    expect(pickDefaultModel(['llama3.2:3b', 'qwen3.5:0.8b', 'gemma4:e4b'])).toBe('qwen3.5:0.8b')
    expect(pickDefaultModel(['llama3.2:3b', 'gemma4:e4b'])).toBe('gemma4:e4b')
    expect(pickDefaultModel(['llama3.2:3b', 'gemma4:e4b'], 'llama3.2:3b')).toBe('llama3.2:3b')
    expect(pickDefaultModel([])).toBe('qwen3.5:0.8b')
  })

  test('parseFeedbackJson handles fenced JSON and plain fallback', () => {
    const fenced = '```json\n{"summaryEs":"Buen ritmo","naturalVersion":"I need to go","topErrors":[{"heard":"I need go","better":"I need to go","whyEs":"falta to"}]}\n```'
    const parsed = parseFeedbackJson(fenced)
    expect(parsed.summaryEs).toBe('Buen ritmo')
    expect(parsed.topErrors.length).toBe(1)
    expect(parsed.topErrors[0].better).toBe('I need to go')

    const weird = parseFeedbackJson('{"summaryEs":null,"topErrors":[{"heard":null,"better":["go to"],"whyEs":["falta","to"]}]}')
    expect(weird.topErrors.length).toBe(1)
    expect(weird.topErrors[0].better).toBe('go to')
    expect(weird.topErrors[0].whyEs).toBe('falta · to')

    const fallback = parseFeedbackJson('Plain coaching note.')
    expect(fallback.rawFallback).toBe(true)
    expect(fallback.summaryEs).toBe('Plain coaching note.')
  })

  test('buildRoleplaySystem embeds scene, level and target patterns', () => {
    const prompt = buildRoleplaySystem({
      scene: { title: 'Café', context: 'Ordering coffee' },
      level: 'A2',
      targetPatterns: ['would like to', 'can'],
    })
    expect(prompt).toContain('Café')
    expect(prompt).toContain('A2')
    expect(prompt).toContain('would like to, can')
    expect(prompt).toContain('Do NOT correct grammar')
  })

  test('buildAutoMistakeMessages stays honest for shadowing transcripts', () => {
    const { system, messages } = buildAutoMistakeMessages({
      expected: 'she wants to go home',
      heard: 'she want go home',
      source: 'shadowing',
      level: 'A1',
    })
    expect(system).toContain('NOT raw audio')
    expect(messages[0].content).toContain('she wants to go home')
    expect(messages[0].content).toContain('she want go home')
  })

  test('parseAutoMistakeJson handles fenced JSON and plain fallback', () => {
    const fenced = '```json\n{"whyEs":"Faltó la -s y to.","tipEs":"Decilo despacio.","better":"she wants to go home"}\n```'
    const parsed = parseAutoMistakeJson(fenced, 'fallback')
    expect(parsed.rawFallback).toBe(false)
    expect(parsed.whyEs).toBe('Faltó la -s y to.')
    expect(parsed.better).toBe('she wants to go home')

    const plain = parseAutoMistakeJson('Simple explanation', 'expected text')
    expect(plain.rawFallback).toBe(true)
    expect(plain.whyEs).toBe('Simple explanation')
    expect(plain.better).toBe('expected text')
  })
})
