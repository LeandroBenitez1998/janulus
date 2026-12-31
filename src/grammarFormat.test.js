import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initEngine } from './engine.js'
import { formatGrammarBody, parseExampleChips, splitTranslation } from './grammarFormat.js'

beforeAll(async () => {
  await initEngine(readFileSync(resolve(import.meta.dir, 'engine/janulus_engine.wasm')))
})

describe('grammarFormat', () => {
  test('turns wrapped PDF text into subheadings, numbered rules and separated examples', () => {
    const raw = [
      'FORMAS:',
      'Generalmente en inglés el plural se obtiene',
      'añadiendo una -s al singular.',
      '1. Cuando el nombre acaba en -s o -x,',
      'se añade -es. Por ejemplo: bus, buses; box, boxes.',
      '2. Cuando acaba en -f o -fe:',
      'Ahora bien, algunos sustantivos cambian a -ves.',
    ].join('\n')

    const blocks = formatGrammarBody(raw)
    expect(blocks[0]).toEqual({ type: 'subheading', text: 'FORMAS' })
    expect(blocks[1].type).toBe('paragraph')
    expect(blocks[1].text).toContain('añadiendo una -s al singular.')
    expect(blocks[2].type).toBe('rule')
    expect(blocks[2].num).toBe('1')
    expect(blocks[2].examples).toBe('bus, buses; box, boxes.')
    expect(blocks[3].type).toBe('rule')
    expect(blocks[3].notes.length).toBe(1)
  })

  test('nests sub-rules (2.1, 2.2, 2.3 -> 3 -> 3.1, 3.2 -> 4) and parses glossary + pairs', () => {
    const nested = [
      '1. Regla base.',
      '2. Cuando acaba en -o:',
      '1. Añadir -s.',
      '2. Añadir -es.',
      '3. Ambas formas.',
      '3. Cuando acaba en -y:',
      '1. Tras vocal: -s.',
      '2. Tras consonante: -ies.',
      '4. Cuando acaba en -f.',
    ].join('\n')
    const nBlocks = formatGrammarBody(nested)
    expect(nBlocks.map((b) => `${b.num}:${b.depth}`)).toEqual([
      '1:0',
      '2:0',
      '2.1:1',
      '2.2:1',
      '2.3:1',
      '3:0',
      '3.1:1',
      '3.2:1',
      '4:0',
    ])

    const gloss = [
      'Intro.',
      '- cattle -- ganado',
      'Many cattle were here.',
      'Sin embargo, dos cambian:',
      '- folks -- amigos',
    ].join('\n')
    const gBlocks = formatGrammarBody(gloss)
    expect(gBlocks.map((b) => b.type)).toEqual(['paragraph', 'glossary', 'note', 'glossary'])
    expect(gBlocks[1].key).toBe('cattle')
    expect(gBlocks[1].examples).toBe('Many cattle were here.')

    const pairs = ['1) GRIEGO:', 'Criterion - criteria', 'Datum - data'].join('\n')
    const pBlocks = formatGrammarBody(pairs)
    expect(pBlocks[1]).toMatchObject({ type: 'pair', key: 'Criterion', text: 'criteria' })
    expect(pBlocks[2]).toMatchObject({ type: 'pair', key: 'Datum', text: 'data' })
  })

  test('splits curated translations and ignores commas inside parentheses', () => {
    expect(splitTranslation('Many cattle were here. || Mucho ganado estaba aquí.')).toEqual({
      text: 'Many cattle were here.',
      translation: 'Mucho ganado estaba aquí.',
    })
    expect(splitTranslation('Sin traducción')).toEqual({
      text: 'Sin traducción',
      translation: '',
    })

    const chips = parseExampleChips(
      'Irish (adj.), the Irish (los irlandeses); an Englishman, an Englishwoman (un inglés, una inglesa).',
    )
    expect(chips).toEqual([
      { left: 'Irish (adj.)', right: 'the Irish (los irlandeses)' },
      { left: 'an Englishman', right: 'an Englishwoman (un inglés, una inglesa)' },
    ])
    expect(parseExampleChips('bus, buses; glass, glasses. || autobús, autobuses; vaso, vasos.')).toEqual([
      { left: 'bus', right: 'buses' },
      { left: 'glass', right: 'glasses' },
    ])
  })
})
