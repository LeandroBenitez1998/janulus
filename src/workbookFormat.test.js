import { describe, expect, test } from 'bun:test'
import { blankKey, getInlineBlanks, joinBlankValues, splitPairedAnswer } from './workbookFormat.js'

describe('workbookFormat', () => {
  test('splits dash-paired keys into parts', () => {
    expect(splitPairedAnswer('reads – lee')).toEqual(['reads', 'lee'])
    expect(splitPairedAnswer('had seen – there – the day before')).toEqual([
      'had seen',
      'there',
      'the day before',
    ])
    expect(splitPairedAnswer('reads')).toBeNull()
  })

  test('builds inline blanks when blank count matches paired answer parts', () => {
    const inline = getInlineBlanks({
      prompt: 'She reads a book every night. Verbo: _____ Traducción: _____',
      answer: 'reads – lee',
    })
    expect(inline.parts).toEqual(['reads', 'lee'])
    expect(inline.tokens).toEqual([
      { type: 'text', text: 'She reads a book every night. Verbo: ' },
      { type: 'blank', index: 0, label: 'Verbo' },
      { type: 'text', text: ' Traducción: ' },
      { type: 'blank', index: 1, label: 'Traducción' },
    ])
  })

  test('supports three blanks and one-word preceding text without label', () => {
    const inline = getInlineBlanks({
      prompt: 'She said she _____ him _____ _____.',
      answer: 'had seen – there – the day before',
    })
    expect(inline.parts).toHaveLength(3)
    expect(inline.tokens.filter((t) => t.type === 'blank').map((t) => t.label)).toEqual([
      '',
      '',
      '',
    ])
  })

  test('returns null when blanks do not match or the key is a labelled list', () => {
    expect(
      getInlineBlanks({ prompt: 'He can drive a car. _____', answer: 'Can he drive a car? – Yes, he can.' }),
    ).toBeNull()
    expect(
      getInlineBlanks({
        prompt: 'She used to ride a bike. Negativa: _____ Interrogativa: _____',
        answer: '– Negativa: She didn’t use to ride a bike. – Interrogativa: Did she use to ride a bike?',
      }),
    ).toBeNull()
    expect(
      getInlineBlanks({ prompt: 'We _____ each other _____ 2018.', answer: 'have known' }),
    ).toBeNull()
  })

  test('helpers build stable draft keys and joined attempts', () => {
    expect(blankKey('wb:e3:a', 1)).toBe('wb:e3:a::blank1')
    expect(joinBlankValues([' live ', '', 'vivimos'])).toBe('live – vivimos')
  })
})
