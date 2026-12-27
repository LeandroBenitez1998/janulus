import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import {
  detectConnectedSpeech,
  diffDictation,
  formatSeconds,
  parseTranscript,
  parseYouTubeId,
} from './listening.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('listening helpers', () => {
  test('diffDictation detects exact matches, missing and extra words', () => {
    const exact = diffDictation("She doesn't want to go.", "She doesn't want to go")
    expect(exact.exact).toBe(true)
    expect(exact.accuracy).toBe(100)

    const partial = diffDictation('She want go home', 'She wants to go home')
    expect(partial.exact).toBe(false)
    expect(partial.missed).toEqual(['wants', 'to'])
    expect(partial.tokens.some((t) => t.status === 'extra' && t.word === 'want')).toBe(true)
  })

  test('detectConnectedSpeech surfaces common native reductions', () => {
    const hits = detectConnectedSpeech("I am going to tell you what I should have done, didn't I? Did you hear?")
    const forms = hits.map((h) => h.spoken)
    expect(forms).toContain('gonna')
    expect(forms).toContain('shoulda')
    expect(forms).toContain('didja')
  })

  test('parseTranscript handles SRT, VTT and bracketed plain text', () => {
    const srt = `1\n00:00:01,000 --> 00:00:03,500\nI am going to leave.\n\n2\n00:00:04,000 --> 00:00:06,200\n<i>Did you hear that?</i>`
    const cues = parseTranscript(srt)
    expect(cues.length).toBe(2)
    expect(cues[0].start).toBe(1)
    expect(cues[1].text).toBe('Did you hear that?')

    const plain = parseTranscript('[01:12] Hello there\nJust a line')
    expect(plain[0].start).toBe(72)
    expect(plain[1].start).toBeNull()
    expect(formatSeconds(72)).toBe('01:12')

    const yt = parseTranscript('0:00\nHello everybody!\n1:05\nWelcome to my flat.')
    expect(yt.length).toBe(2)
    expect(yt[0]).toMatchObject({ start: 0, text: 'Hello everybody!' })
    expect(yt[1]).toMatchObject({ start: 65, text: 'Welcome to my flat.' })

    const parens = parseTranscript('(00:00) Stand by for Extra.\n(01:15) Did you get my message?')
    expect(parens.length).toBe(2)
    expect(parens[0]).toMatchObject({ start: 0, text: 'Stand by for Extra.' })
    expect(parens[1]).toMatchObject({ start: 75, text: 'Did you get my message?' })
  })

  test('parseYouTubeId extracts video IDs from common URL forms', () => {
    expect(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeId('https://example.com/video')).toBeNull()
  })
})
