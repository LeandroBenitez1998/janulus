import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import { filterNaturalVoices, isNoveltyVoice, pickBestVoice } from './voices.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

const SAMPLE_VOICES = [
  { name: 'Albert', lang: 'en-US', voiceURI: 'albert' },
  { name: 'Grandpa (inglés (Estados Unidos))', lang: 'en-US', voiceURI: 'grandpa' },
  { name: 'Eddy (inglés (Reino Unido))', lang: 'en-GB', voiceURI: 'eddy' },
  { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel' },
  { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha' },
  { name: 'Ava (Enhanced)', lang: 'en-US', voiceURI: 'ava-enh' },
  { name: 'Karen', lang: 'en-AU', voiceURI: 'karen' },
  { name: 'Monica', lang: 'es-ES', voiceURI: 'monica' },
]

describe('voice selection', () => {
  test('filters out macOS novelty voices and non-English voices', () => {
    expect(isNoveltyVoice(SAMPLE_VOICES[0])).toBe(true)
    expect(isNoveltyVoice(SAMPLE_VOICES[2])).toBe(true)
    expect(isNoveltyVoice(SAMPLE_VOICES[4])).toBe(false)

    const clean = filterNaturalVoices(SAMPLE_VOICES)
    expect(clean.map((v) => v.voiceURI)).toEqual(['ava-enh', 'samantha', 'daniel', 'karen'])
  })

  test('pickBestVoice prefers enhanced/natural voice and ignores saved novelty voice', () => {
    expect(pickBestVoice(SAMPLE_VOICES, '')?.voiceURI).toBe('ava-enh')
    expect(pickBestVoice(SAMPLE_VOICES, 'albert')?.voiceURI).toBe('ava-enh')
    expect(pickBestVoice(SAMPLE_VOICES, 'daniel')?.voiceURI).toBe('daniel')
  })
})
