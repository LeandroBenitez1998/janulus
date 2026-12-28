import { describe, expect, test } from 'bun:test'
import { lookupPresetPhraseMeta, MATRIX_PRESETS } from './presets.js'

function pickVerb(pattern, subject, polarity) {
  if (polarity === 'aff') {
    if (subject.person === 'third') return pattern.third
    if (subject.person === 'first') return pattern.first
    return pattern.text
  }
  if (polarity === 'neg') {
    if (subject.person === 'third') return pattern.neg_third
    if (subject.person === 'first') return pattern.neg_first
    return pattern.neg
  }
  if (subject.person === 'third') return pattern.q_aux_third
  if (subject.person === 'first') return pattern.q_aux_first
  return pattern.q_aux
}

describe('MATRIX_PRESETS integrity', () => {
  test('generates zero duplicate sentences inside every preset × polarity', () => {
    const duplicates = []
    for (const preset of MATRIX_PRESETS) {
      for (const polarity of preset.polarities || ['aff']) {
        const seen = new Set()
        for (const s of preset.subjects) {
          for (const p of preset.patterns) {
            for (const a of preset.actions) {
              const v = pickVerb(p, s, polarity)
              const text =
                polarity === 'q'
                  ? `${v} ${s.text}${p.q_verb ? ` ${p.q_verb}` : ''} ${a.text}?`
                  : `${s.text} ${v} ${a.text}`
              const key = text.toLowerCase().trim()
              if (seen.has(key)) duplicates.push(`${preset.id}:${polarity}:${key}`)
              seen.add(key)
            }
          }
        }
      }
    }
    expect(duplicates).toEqual([])
  })

  test('lookupPresetPhraseMeta recovers Spanish glosses for legacy aff, neg, and q phrases', () => {
    const aff = lookupPresetPhraseMeta('you need to travel to another country')
    expect(aff?.es).toBe('tú · necesitar · viajar a otro país')
    expect(aff?.level).toBe('A1')

    const neg = lookupPresetPhraseMeta("she doesn't want to learn English")
    expect(neg?.es).toBe('ella · no querer · aprender inglés')

    const q = lookupPresetPhraseMeta('Does she want to learn English?')
    expect(q?.es).toBe('¿ella · querer · aprender inglés?')

    expect(lookupPresetPhraseMeta('completely custom user sentence')).toBeNull()
  })
})
